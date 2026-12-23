package io.github.luversof.boot.autoconfigure.devcheck.servlet;

import java.lang.reflect.Method;
import java.util.Arrays;

import org.springframework.beans.factory.ListableBeanFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication.Type;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.webmvc.autoconfigure.DispatcherServletPath;
import org.springframework.boot.webmvc.autoconfigure.WebMvcRegistrations;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.web.servlet.DispatcherServlet;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import io.github.luversof.boot.devcheck.DevCheckProperties;
import io.github.luversof.boot.devcheck.annotation.DevCheckApiController;
import io.github.luversof.boot.devcheck.annotation.DevCheckController;
import io.github.luversof.boot.devcheck.annotation.DevCheckViewController;
import io.github.luversof.boot.devcheck.controller.DevCheckConfigurationMetadataController;
import io.github.luversof.boot.devcheck.controller.DevCheckCoreController;
import io.github.luversof.boot.devcheck.controller.DevCheckCoreViewController;
import io.github.luversof.boot.devcheck.controller.servlet.DevCheckApiMvcController;
import io.github.luversof.boot.devcheck.service.DevCheckUtilInfoService;
import io.github.luversof.boot.devcheck.service.servlet.DevCheckInfoMvcService;
import jakarta.servlet.Servlet;

@AutoConfiguration
@ConditionalOnClass({Servlet.class, DispatcherServlet.class})
@ConditionalOnWebApplication(type = Type.SERVLET)
@ConditionalOnProperty(prefix = "bluesky-boot.dev-check", name = "enabled", havingValue = "true")
@EnableConfigurationProperties(DevCheckProperties.class)
public class DevCheckMvcAutoConfiguration implements WebMvcConfigurer {

  private final String[] pathPrefixes;

  private final ObjectProvider<DispatcherServletPath> dispatcherServletPath;

  public DevCheckMvcAutoConfiguration(
      DevCheckProperties devCheckProperties,
      ObjectProvider<DispatcherServletPath> dispatcherServletPath) {
    this.pathPrefixes = devCheckProperties.getPathPrefixes();
    this.dispatcherServletPath = dispatcherServletPath;
  }

  @Bean
  DevCheckInfoMvcService blueskyBootDevCheckInfoMvcService() {
    return new DevCheckInfoMvcService(pathPrefixes);
  }

  @Bean
  DevCheckApiMvcController blueskyBootDevCheckApiMvcController(
      DevCheckInfoMvcService devCheckInfoMvcService,
      DevCheckUtilInfoService devCheckUtilInfoService) {
    return new DevCheckApiMvcController(devCheckInfoMvcService, devCheckUtilInfoService);
  }

  @Bean
  DevCheckCoreViewController blueskyBootDevCheckCoreViewController() {
    return new DevCheckCoreViewController();
  }

  @Bean
  DevCheckCoreController blueskyBootDevCheckCoreController(ApplicationContext applicationContext) {
    return new DevCheckCoreController(applicationContext);
  }

  @Bean
  DevCheckConfigurationMetadataController blueskyBootDevCheckConfigurationMetadataController(
      ConfigurableEnvironment environment) {
    return new DevCheckConfigurationMetadataController(environment);
  }

  @Bean
  WebMvcRegistrations blueskyBootDevCheckwebMvcRegistrations() {
    return new WebMvcRegistrations() {
      @Override
      public RequestMappingHandlerMapping getRequestMappingHandlerMapping() {
        return new RequestMappingHandlerMapping() {

          @Override
          protected RequestMappingInfo getMappingForMethod(Method method, Class<?> handlerType) {
            RequestMappingInfo mappingInfo = super.getMappingForMethod(method, handlerType);
            if (mappingInfo != null && isDevCheckHandler(handlerType)) {
              // prefix 도 이 handler mapping 의 매칭 방식(PathPatternParser / AntPathMatcher)으로 만든다.
              // 기본 옵션으로 만들면 PathPattern 조건이 되어, ant-path-matcher 를 쓰는 앱에서는 문자열 패턴
              // 조건과 합쳐지지 않고 "Neither PathPatterns nor String patterns condition" 으로 기동이 실패한다.
              return RequestMappingInfo.paths(pathPrefixes)
                  .options(getBuilderConfiguration())
                  .build()
                  .combine(mappingInfo);
            }
            return mappingInfo;
          }
        };
      }
    };
  }

  /**
   * 접두어가 실제로 붙었는지 기동 때 확인한다. Boot 는 WebMvcRegistrations 가 하나일 때만 쓰므로, 앱이 하나 더 두거나
   * {@code @EnableWebMvc} 를 쓰면 위 등록이 버려져 dev-check 주소가 접두어 없이 루트에 열린다.
   */
  @Bean
  SmartInitializingSingleton blueskyBootDevCheckPathPrefixVerifier(
      ListableBeanFactory beanFactory) {
    return () ->
        beanFactory.getBeansOfType(RequestMappingHandlerMapping.class).values().stream()
            .flatMap(mapping -> mapping.getHandlerMethods().entrySet().stream())
            .filter(entry -> isDevCheckHandler(entry.getValue().getBeanType()))
            .flatMap(entry -> entry.getKey().getPatternValues().stream())
            .filter(pattern -> Arrays.stream(pathPrefixes).noneMatch(pattern::startsWith))
            .findFirst()
            .ifPresent(pattern -> {
              throw new IllegalStateException(
                  "dev-check mapping "
                      + pattern
                      + " is not under path prefixes "
                      + Arrays.toString(pathPrefixes)
                      + ": another WebMvcRegistrations bean or @EnableWebMvc replaced the dev-check"
                      + " handler mapping");
            });
  }

  private static boolean isDevCheckHandler(Class<?> handlerType) {
    return handlerType.isAnnotationPresent(DevCheckController.class)
        || handlerType.isAnnotationPresent(DevCheckApiController.class)
        || handlerType.isAnnotationPresent(DevCheckViewController.class);
  }

  @Override
  public void addViewControllers(ViewControllerRegistry registry) {
    // 리다이렉트 주소에는 컨텍스트 경로만 자동으로 붙는다 - spring.mvc.servlet.path 는 직접 붙인다
    var servletPath = dispatcherServletPath.getIfAvailable(() -> () -> "");
    for (var pathPrefix : pathPrefixes) {
      registry.addRedirectViewController(
          pathPrefix, servletPath.getRelativePath(pathPrefix + "/index"));
    }
  }
}
