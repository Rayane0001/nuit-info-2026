/** Anti-pattern: String concatenation with + inside a loop. */
public class Before {
  public static void main(String[] args) {
    final int parts = 60_000;
    String result = "";
    for (int i = 0; i < parts; i++) {
      result = result + (i % 10);
    }
    long checksum = 0;
    for (int i = 0; i < result.length(); i++) {
      checksum += result.charAt(i);
    }
    System.out.println(result.length());
    System.out.println(checksum);
  }
}
