package io.github.luversof.boot.devcheck.service;

import io.github.luversof.boot.devcheck.annotation.DevCheckUtil;

@DevCheckUtil
public final class SampleDevCheckUtil {

  private SampleDevCheckUtil() {}

  public static String echo(String value) {
    return value;
  }

  // 인스턴스 메서드는 목록에 나오지 않아야 한다
  public String instanceMethod() {
    return "instance";
  }

  public static String alpha() {
    return "alpha";
  }
}
