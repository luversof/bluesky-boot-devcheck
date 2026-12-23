package verify;

import io.github.luversof.boot.devcheck.annotation.DevCheckController;
import io.github.luversof.boot.devcheck.annotation.DevCheckDescription;
import io.github.luversof.boot.devcheck.annotation.DevCheckUtil;
import java.util.Map;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;

/** Throwaway consumer app: one dev-check controller and one util class, as the README describes. */
@SpringBootApplication
public class VerifyApplication {

  public static void main(String[] args) {
    // same value as in application.properties: a key that a system value overrides
    System.setProperty("bluesky-boot.locale.enabled-locales", "ko_KR");
    SpringApplication.run(VerifyApplication.class, args);
  }

  @DevCheckController
  @RequestMapping(value = "/verify", produces = MediaType.APPLICATION_JSON_VALUE)
  static class VerifyDevCheckController {

    @DevCheckDescription("verify fruit")
    @GetMapping("/fruit")
    Map<String, Object> fruit() {
      return Map.of("name", "apple", "price", 1200, "serial", 9007199254740993L);
    }

    @DevCheckDescription("verify by id")
    @GetMapping("/fruit/{id}")
    Map<String, Object> fruitById(@PathVariable String id) {
      return Map.of("id", id);
    }

    @DevCheckDescription("verify three urls")
    @GetMapping({"/basket/a", "/basket/b", "/basket/c"})
    Map<String, Object> basket() {
      return Map.of("size", 3);
    }

    @DevCheckDescription(displayable = false)
    @GetMapping("/hidden")
    String hidden() {
      return "\"hidden\"";
    }
  }

  @DevCheckUtil
  public static final class VerifyUtil {

    private VerifyUtil() {}

    public String instanceGreet() {
      return "not static, so not listed";
    }

    @DevCheckDescription("verify greeting")
    public static String greet(String name) {
      return "hello " + name;
    }

    @DevCheckDescription(displayable = false)
    public static String hiddenGreet() {
      return "hidden";
    }
  }
}
