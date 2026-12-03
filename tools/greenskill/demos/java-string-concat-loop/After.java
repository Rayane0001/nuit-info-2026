/** Fix: StringBuilder reuses a mutable buffer. */
public class After {
  public static void main(String[] args) {
    final int parts = 60_000;
    StringBuilder sb = new StringBuilder(parts);
    for (int i = 0; i < parts; i++) {
      sb.append(i % 10);
    }
    String result = sb.toString();
    long checksum = 0;
    for (int i = 0; i < result.length(); i++) {
      checksum += result.charAt(i);
    }
    System.out.println(result.length());
    System.out.println(checksum);
  }
}
