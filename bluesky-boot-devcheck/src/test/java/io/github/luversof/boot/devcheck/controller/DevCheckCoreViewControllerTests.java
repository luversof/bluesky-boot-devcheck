package io.github.luversof.boot.devcheck.controller;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.http.HttpStatus;

class DevCheckCoreViewControllerTests {

  private final DevCheckCoreViewController controller = new DevCheckCoreViewController();

  @Test
  void pagesAreRevalidatedOnEveryLoad() {
    // 예전에는 365일 캐시라 라이브러리를 올려도 옛 화면이 남았다
    for (var entity :
        List.of(
            controller.index(),
            controller.util(),
            controller.jsonView(),
            controller.propertiesView())) {
      assertThat(entity.getStatusCode()).isEqualTo(HttpStatus.OK);
      assertThat(entity.getHeaders().getCacheControl()).isEqualTo("no-cache");
    }
  }

  @Test
  void sharedFavoritesScriptIsServedAsJavaScript() throws IOException {
    // nosniff 가 켜진 앱에서는 text/html 로 내준 스크립트를 브라우저가 실행하지 않는다
    var entity = controller.favorites();
    assertThat(entity.getStatusCode()).isEqualTo(HttpStatus.OK);
    assertThat(entity.getHeaders().getContentType()).hasToString("text/javascript");
    assertThat(entity.getBody().getContentAsString(StandardCharsets.UTF_8))
        .contains("function applyFavoritesUI");
  }

  @Test
  void pagesAreNotUnderStaticResources() throws IOException {
    // static/ 아래면 Boot 기본 정적 리소스로 dev-check 를 꺼도 열린다
    assertThat(new PathMatchingResourcePatternResolver().getResources("classpath*:static/_check/*"))
        .isEmpty();
  }
}
