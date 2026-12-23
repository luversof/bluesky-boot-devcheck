package io.github.luversof.boot.autoconfigure.devcheck;

import static io.github.luversof.boot.autoconfigure.devcheck.AutoConfigurationTestInfo.BASE_PROPERTY;
import static io.github.luversof.boot.autoconfigure.devcheck.AutoConfigurationTestInfo.DEVCHECK_CORE_SERVLET_USER_CONFIGURATION;
import static io.github.luversof.boot.autoconfigure.devcheck.AutoConfigurationTestInfo.DEVCHECK_SERVLET_CONFIGURATION;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.logging.ConditionEvaluationReportLoggingListener;
import org.springframework.boot.logging.LogLevel;
import org.springframework.boot.test.context.runner.WebApplicationContextRunner;
import org.springframework.boot.webmvc.autoconfigure.DispatcherServletPath;
import org.springframework.boot.webmvc.autoconfigure.WebMvcRegistrations;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import io.github.luversof.boot.devcheck.controller.DevCheckConfigurationMetadataController;
import io.github.luversof.boot.devcheck.controller.DevCheckCoreController;

class DevCheckCoreAutoServletConfigurationTests {

  private static final Logger log =
      LoggerFactory.getLogger(DevCheckCoreAutoServletConfigurationTests.class);

  private final WebApplicationContextRunner contextRunner =
      new WebApplicationContextRunner()
          .withInitializer(ConditionEvaluationReportLoggingListener.forLogLevel(LogLevel.INFO))
          .withPropertyValues(BASE_PROPERTY)
          .withConfiguration(AutoConfigurations.of(DEVCHECK_SERVLET_CONFIGURATION))
          .withUserConfiguration(DEVCHECK_CORE_SERVLET_USER_CONFIGURATION);

  @Test
  void hasCoreDevCheckController() {
    this.contextRunner.run(context -> {
      assertThat(context).hasSingleBean(DevCheckCoreController.class);
    });
  }

  @Test
  void hasConfigurationMetadataController() {
    this.contextRunner.run(context -> {
      assertThat(context).hasSingleBean(DevCheckConfigurationMetadataController.class);
      var metadata =
          context.getBean(DevCheckConfigurationMetadataController.class).configurationMetadata();
      assertThat(metadata).containsKeys("sources", "documents");
      assertThat((java.util.List<?>) metadata.get("documents")).isNotEmpty();
      log.debug(
          "configuration metadata documents : {}",
          ((java.util.List<?>) metadata.get("sources")).size());
    });
  }

  @Test
  @SuppressWarnings("unchecked")
  void applicationPropertiesReturnsConfiguredValuesForRequestedPrefix() {
    this.contextRunner
        .withPropertyValues(
            "bluesky-boot.core.module-name-set=a,b",
            "bluesky-boot.core.some-password=verysecret",
            "bluesky-boot.core.api-key=sk-live-123",
            "bluesky-boot.core.key-store=classpath:keystore.p12",
            "bluesky-boot.core.db-url=jdbc:mysql://app:dbpass@db.local:3306/main",
            "bluesky-boot.core.redis-url=redis://:at@pass@redis.local:6379/0",
            "bluesky-boot.core.query-url=jdbc:mysql://db.local/main?user=app&password=qpass&ssl=true",
            "bluesky-boot.core.mssql-url=jdbc:sqlserver://db.local;user=app;Password=mpass",
            "bluesky-boot.core.raw-source=resolved-value",
            "bluesky-boot.core.placeholder-sample=${bluesky-boot.core.raw-source}")
        .run(context -> {
          var controller = context.getBean(DevCheckConfigurationMetadataController.class);

          var body = controller.applicationProperties(java.util.List.of("bluesky-boot.core"));
          var properties = (java.util.List<java.util.Map<String, Object>>) body.get("properties");
          var byName = new java.util.HashMap<String, Object>();
          properties.forEach(entry -> byName.put((String) entry.get("name"), entry.get("value")));

          assertThat(byName).containsEntry("bluesky-boot.core.module-name-set", "a,b");

          // the file value is reported as written; the resolved one comes separately
          var placeholder =
              properties.stream()
                  .filter(entry -> "bluesky-boot.core.placeholder-sample".equals(entry.get("name")))
                  .findFirst()
                  .orElseThrow();
          assertThat(placeholder).containsEntry("value", "${bluesky-boot.core.raw-source}");
          assertThat(placeholder).containsEntry("resolvedValue", "resolved-value");
          assertThat(byName).containsEntry("bluesky-boot.core.some-password", "****");
          assertThat(byName).containsEntry("bluesky-boot.core.api-key", "****");
          // "key" alone is not a secret: a keystore path stays readable
          assertThat(byName).containsEntry("bluesky-boot.core.key-store", "classpath:keystore.p12");
          // a password inside a URL value is hidden, the rest of the URL stays readable
          assertThat(byName)
              .containsEntry(
                  "bluesky-boot.core.db-url", "jdbc:mysql://app:****@db.local:3306/main");
          // an "@" inside the password is hidden up to the host
          assertThat(byName)
              .containsEntry("bluesky-boot.core.redis-url", "redis://:****@redis.local:6379/0");
          // a password given as a URL parameter is hidden too, other parameters stay readable
          assertThat(byName)
              .containsEntry(
                  "bluesky-boot.core.query-url",
                  "jdbc:mysql://db.local/main?user=app&password=****&ssl=true");
          assertThat(byName)
              .containsEntry(
                  "bluesky-boot.core.mssql-url",
                  "jdbc:sqlserver://db.local;user=app;Password=****");
          assertThat(properties.toString())
              .doesNotContain("dbpass", "sk-live-123", "qpass", "mpass", "at@pass");
          assertThat(byName.keySet()).allMatch(name -> name.startsWith("bluesky-boot.core"));

          // no prefix requested -> nothing, so the whole environment is never dumped
          var empty = (java.util.List<?>) controller.applicationProperties(null).get("properties");
          assertThat(empty).isEmpty();
        });
  }

  @Test
  @SuppressWarnings("unchecked")
  void secretsStayMaskedBehindPlaceholdersAndOtherSpellings() {
    this.contextRunner
        .withPropertyValues(
            "app.db-password=hunter2",
            "app.direct=${app.db-password}",
            "app.indirect=${app.direct}",
            "app.with-default=${other.password:fallback9}",
            "app.loop=${app.loop}",
            "app.accessKey=AKIA9",
            "app.api_key=ak9",
            "encrypt.key=symmetric9")
        .run(context -> {
          var controller = context.getBean(DevCheckConfigurationMetadataController.class);

          var properties =
              (java.util.List<java.util.Map<String, Object>>)
                  controller
                      .applicationProperties(java.util.List.of("app", "encrypt"))
                      .get("properties");

          assertThat(properties).hasSize(8);
          assertThat(properties.toString())
              .contains("value=${app.db-password}", "value=${other.password:****}")
              .doesNotContain("hunter2", "fallback9", "AKIA9", "ak9", "symmetric9");
        });
  }

  @Test
  void pathPrefixWithoutLeadingSlashWorks() {
    this.contextRunner
        .withPropertyValues("bluesky-boot.dev-check.path-prefixes=_check")
        .run(context ->
            MockMvcBuilders.webAppContextSetup(context)
                .build()
                .perform(get("/_check/index"))
                .andExpect(status().isOk()));
  }

  @Test
  void prefixRedirectKeepsTheServletPath() {
    this.contextRunner
        .withBean(DispatcherServletPath.class, () -> () -> "/api")
        .run(context ->
            MockMvcBuilders.webAppContextSetup(context)
                .build()
                .perform(get("/_check"))
                .andExpect(redirectedUrl("/api/_check/index")));
  }

  @Test
  @SuppressWarnings("unchecked")
  void fileValueStaysListedWhenASystemValueOverridesIt() {
    this.contextRunner
        .withPropertyValues("app.color=file")
        .withSystemProperties("app.color=system", "app.only-system=x")
        .run(context -> {
          var properties =
              (java.util.List<java.util.Map<String, Object>>)
                  context
                      .getBean(DevCheckConfigurationMetadataController.class)
                      .applicationProperties(java.util.List.of("app"))
                      .get("properties");

          assertThat(properties)
              .extracting(entry -> entry.get("kind") + ":" + entry.get("value"))
              .containsExactlyInAnyOrder("other:file", "system:system", "system:x");
        });
  }

  @Test
  void configurationMetadataIsMappedUnderCheckPrefix() {
    this.contextRunner.run(context -> {
      var patterns =
          context.getBean(RequestMappingHandlerMapping.class).getHandlerMethods().keySet().stream()
              .map(Object::toString)
              .toList();
      assertThat(patterns)
          .anyMatch(p -> p.contains("/_check/devcheck/metadata/configurationMetadata"));
    });
  }

  @Test
  void pagesLoadTheSharedScriptsUnderThePrefix() {
    this.contextRunner.run(context -> {
      var mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
      // 화면은 상대 경로 favorites.js 로 불러온다 - 브라우저처럼 Accept */* 로 요청
      mockMvc
          .perform(get("/_check/favorites.js").accept(MediaType.ALL))
          .andExpect(status().isOk())
          .andExpect(content().contentType("text/javascript"));
      mockMvc
          .perform(get("/_check/util").accept(MediaType.TEXT_HTML))
          .andExpect(status().isOk())
          .andExpect(content().string(containsString("<script src=\"favorites.js\"></script>")));
      mockMvc
          .perform(get("/_check/json.js").accept(MediaType.ALL))
          .andExpect(status().isOk())
          .andExpect(content().contentType("text/javascript"));
      for (var page : java.util.List.of("jsonView", "propertiesView")) {
        mockMvc
            .perform(get("/_check/" + page).accept(MediaType.TEXT_HTML))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("<script src=\"json.js\"></script>")));
      }
    });
  }

  @Test
  void failsFastWhenAnotherWebMvcRegistrationsDropsThePrefix() {
    // Boot 는 WebMvcRegistrations 가 둘이면 아무것도 쓰지 않는다 - 그러면 dev-check 가 접두어 없이 루트에 열린다
    this.contextRunner
        .withBean(
            "appWebMvcRegistrations", WebMvcRegistrations.class, () -> new WebMvcRegistrations() {})
        .run(context -> {
          assertThat(context).hasFailed();
          assertThat(context.getStartupFailure())
              .hasStackTraceContaining("is not under path prefixes [/_check]");
        });
  }
}
