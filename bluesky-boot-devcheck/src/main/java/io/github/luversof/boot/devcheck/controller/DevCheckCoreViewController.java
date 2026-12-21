package io.github.luversof.boot.devcheck.controller;

import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;

import io.github.luversof.boot.devcheck.annotation.DevCheckViewController;

@DevCheckViewController
public class DevCheckCoreViewController {

  private static final String TEXT_JAVASCRIPT = "text/javascript";

  // 화면은 static/ 밖에 둔다 - static/ 아래면 Boot 가 dev-check 를 꺼도 누구에게나 내준다

  @GetMapping("/index")
  public ResponseEntity<Resource> index() {
    return forwardToStaticResource("META-INF/devcheck/devCheckInfo.html");
  }

  @GetMapping("/util")
  public ResponseEntity<Resource> util() {
    return forwardToStaticResource("META-INF/devcheck/devCheckUtilInfo.html");
  }

  @GetMapping("/jsonView")
  public ResponseEntity<Resource> jsonView() {
    return forwardToStaticResource("META-INF/devcheck/devCheckJsonView.html");
  }

  @GetMapping("/propertiesView")
  public ResponseEntity<Resource> propertiesView() {
    return forwardToStaticResource("META-INF/devcheck/devCheckPropertiesView.html");
  }

  /** index·util 화면이 함께 쓰는 즐겨찾기 스크립트. 화면과 같은 접두어 아래라 상대 경로로 불러온다. */
  @GetMapping(value = "/favorites.js", produces = TEXT_JAVASCRIPT)
  public ResponseEntity<Resource> favorites() {
    return forwardToStaticResource(
        "META-INF/devcheck/devCheckFavorites.js", MediaType.parseMediaType(TEXT_JAVASCRIPT));
  }

  /** jsonView·propertiesView 화면이 함께 쓰는 JSON 스크립트. */
  @GetMapping(value = "/json.js", produces = TEXT_JAVASCRIPT)
  public ResponseEntity<Resource> json() {
    return forwardToStaticResource(
        "META-INF/devcheck/devCheckJson.js", MediaType.parseMediaType(TEXT_JAVASCRIPT));
  }

  private ResponseEntity<Resource> forwardToStaticResource(String resourcePath) {
    return forwardToStaticResource(resourcePath, MediaType.TEXT_HTML);
  }

  private ResponseEntity<Resource> forwardToStaticResource(
      String resourcePath, MediaType mediaType) {
    ClassPathResource resource = new ClassPathResource(resourcePath);
    if (!resource.exists()) {
      return ResponseEntity.notFound().build();
    }
    // 라이브러리를 올리면 화면도 바로 바뀌어야 한다 - 예전 365일 캐시는 옛 화면을 붙잡았다
    return ResponseEntity.ok()
        .contentType(mediaType)
        .cacheControl(CacheControl.noCache())
        .body(resource);
  }
}
