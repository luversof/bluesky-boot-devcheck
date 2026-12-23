package io.github.luversof.boot.devcheck.controller;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.EnumerablePropertySource;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

import io.github.luversof.boot.devcheck.annotation.DevCheckController;
import io.github.luversof.boot.devcheck.annotation.DevCheckDescription;

/**
 * Serves the Spring configuration metadata found on the classpath.
 *
 * <p>The metadata is generated at build time by the configuration processor and describes every
 * supported property (name, type, default value, description). The properties viewer uses it for
 * key completion and validation.
 *
 * <p>Documents are returned verbatim - this module has no JSON parser on its compile classpath, so
 * merging is left to the caller.
 *
 * @author bluesky
 */
@DevCheckController
@RequestMapping(value = "/devcheck/metadata", produces = MediaType.APPLICATION_JSON_VALUE)
public class DevCheckConfigurationMetadataController {

  private static final String KIND_SYSTEM = "system";

  private static final Logger LOGGER =
      LoggerFactory.getLogger(DevCheckConfigurationMetadataController.class);

  private static final String[] METADATA_LOCATIONS = {
    "classpath*:META-INF/spring-configuration-metadata.json",
    "classpath*:META-INF/additional-spring-configuration-metadata.json"
  };

  /** Property names that look like a secret are reported masked. Compared without - and _. */
  private static final String[] SECRET_HINTS = {
    "password",
    "secret",
    "token",
    "credential",
    "apikey",
    "accesskey",
    "privatekey",
    "signingkey",
    "passphrase"
  };

  /** The password part of {@code scheme://user:password@host}, which can sit in any value. */
  private static final Pattern URL_PASSWORD = Pattern.compile("(://[^/:@\\s]*:)[^/\\s]+@");

  /** A password given as a URL parameter: {@code ?password=...}, {@code ;password=...}. */
  private static final Pattern PARAM_PASSWORD = Pattern.compile("(?i)((?:password|pwd)=)[^&;\\s]+");

  /** The name in {@code ${name}} or {@code ${name:default}}. */
  private static final Pattern PLACEHOLDER = Pattern.compile("\\$\\{([^${}:]+)");

  /** The default in {@code ${name:default}}. */
  private static final Pattern PLACEHOLDER_DEFAULT = Pattern.compile("(\\$\\{[^${}:]+:)[^${}]+");

  private final ConfigurableEnvironment environment;

  public DevCheckConfigurationMetadataController(ConfigurableEnvironment environment) {
    this.environment = environment;
  }

  @DevCheckDescription("설정 메타데이터 조회")
  @GetMapping("/configurationMetadata")
  public Map<String, Object> configurationMetadata() {
    var sources = new ArrayList<String>();
    var documents = new ArrayList<String>();

    var resolver = new PathMatchingResourcePatternResolver();
    for (String location : METADATA_LOCATIONS) {
      Resource[] resources;
      try {
        resources = resolver.getResources(location);
      } catch (IOException e) {
        LOGGER.debug("configuration metadata not readable : {}", location, e);
        continue;
      }
      for (Resource resource : resources) {
        try {
          documents.add(resource.getContentAsString(StandardCharsets.UTF_8));
          sources.add(resource.getDescription());
        } catch (IOException e) {
          LOGGER.debug("failed to read configuration metadata : {}", resource, e);
        }
      }
    }

    Map<String, Object> result = new LinkedHashMap<>();
    result.put("sources", sources);
    result.put("documents", documents);
    return result;
  }

  /**
   * Properties actually configured for this application, limited to the requested prefixes so the
   * response stays about the framework instead of the whole environment. Values are the resolved
   * ones and the source is the winning property source. A file line that a system value (command
   * line, JVM, OS) overrides is listed as well, after the winning entry.
   *
   * @param prefix property name prefixes to include; nothing is returned without one
   */
  @DevCheckDescription("prefix별 적용 properties 조회")
  @GetMapping("/applicationProperties")
  public Map<String, Object> applicationProperties(
      @RequestParam(name = "prefix", required = false) List<String> prefix) {
    var properties = new ArrayList<Map<String, Object>>();
    var seen = new LinkedHashSet<String>();
    var seenSystem = new LinkedHashSet<String>();

    if (prefix != null && !prefix.isEmpty()) {
      for (PropertySource<?> propertySource : environment.getPropertySources()) {
        if (propertySource instanceof EnumerablePropertySource<?> enumerable) {
          var system = KIND_SYSTEM.equals(sourceKind(propertySource.getName()));
          collectProperties(enumerable, prefix, system ? seenSystem : seen, properties);
        }
      }
    }

    var result = new LinkedHashMap<String, Object>();
    result.put("properties", properties);
    return result;
  }

  private void collectProperties(
      EnumerablePropertySource<?> propertySource,
      List<String> prefix,
      Set<String> seen,
      List<Map<String, Object>> properties) {
    String[] names;
    try {
      names = propertySource.getPropertyNames();
    } catch (RuntimeException e) {
      LOGGER.debug("property source not enumerable : {}", propertySource.getName(), e);
      return;
    }
    for (String name : names) {
      if (matchesPrefix(name, prefix) && seen.add(name)) {
        addProperty(propertySource, name, properties);
      }
    }
  }

  private void addProperty(
      EnumerablePropertySource<?> propertySource,
      String name,
      List<Map<String, Object>> properties) {
    Object raw;
    try {
      raw = propertySource.getProperty(name);
    } catch (RuntimeException e) {
      LOGGER.debug("property not readable : {}", name, e);
      return;
    }

    var secret = isSecret(name);
    var value = Objects.toString(raw, null);
    var refersToSecret = refersToSecret(value, new HashSet<>());
    if (refersToSecret) {
      value = PLACEHOLDER_DEFAULT.matcher(value).replaceAll("$1****");
    }
    var entry = new LinkedHashMap<String, Object>();
    entry.put("name", name);
    // as written in the file: placeholders and expressions are left untouched
    entry.put("value", secret ? "****" : maskUrlPassword(value));
    // what the application ends up using once placeholders are resolved
    entry.put(
        "resolvedValue",
        secret || refersToSecret ? "****" : maskUrlPassword(resolveProperty(name)));
    entry.put("source", propertySource.getName());
    entry.put("kind", sourceKind(propertySource.getName()));
    properties.add(entry);
  }

  private String resolveProperty(String name) {
    // resolving can fail on an unresolvable placeholder - that must not fail the call
    try {
      return environment.getProperty(name);
    } catch (RuntimeException e) {
      LOGGER.debug("property not resolvable : {}", name, e);
      return null;
    }
  }

  private boolean matchesPrefix(String name, List<String> prefixes) {
    for (String candidate : prefixes) {
      if (name.equals(candidate) || name.startsWith(candidate + ".")) {
        return true;
      }
    }
    return false;
  }

  /**
   * Where a value was written by hand: "config" for application.properties / yaml (including
   * profile specific files), "system" for JVM and OS supplied values.
   */
  private String sourceKind(String sourceName) {
    if (sourceName == null) {
      return "other";
    }
    if (sourceName.startsWith("Config resource") || sourceName.contains("applicationConfig")) {
      return "config";
    }
    if (sourceName.startsWith("system")
        || sourceName.contains("systemEnvironment")
        || sourceName.contains("systemProperties")
        || sourceName.contains("commandLineArgs")) {
      return KIND_SYSTEM;
    }
    return "other";
  }

  private static String maskUrlPassword(String value) {
    if (value == null) {
      return null;
    }
    var masked = URL_PASSWORD.matcher(value).replaceAll("$1****@");
    return PARAM_PASSWORD.matcher(masked).replaceAll("$1****");
  }

  /** Whether resolving the value pulls in a secret property, directly or through others. */
  private boolean refersToSecret(String value, Set<String> visited) {
    if (value == null) {
      return false;
    }
    return PLACEHOLDER
        .matcher(value)
        .results()
        .map(match -> match.group(1).trim())
        .filter(visited::add)
        .anyMatch(name -> isSecret(name) || refersToSecret(rawValue(name), visited));
  }

  private String rawValue(String name) {
    for (PropertySource<?> propertySource : environment.getPropertySources()) {
      var raw = propertySource.getProperty(name);
      if (raw != null) {
        return raw.toString();
      }
    }
    return null;
  }

  private boolean isSecret(String name) {
    var lower = name.toLowerCase(Locale.ROOT).replaceAll("[-_]", "");
    if (lower.equals("encrypt.key")) { // spring cloud config 의 대칭 키
      return true;
    }
    for (String hint : SECRET_HINTS) {
      if (lower.contains(hint)) {
        return true;
      }
    }
    return false;
  }
}
