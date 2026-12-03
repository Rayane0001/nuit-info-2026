/* Fix: call strlen once (or walk until '\\0') so the loop is O(n). */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
  const size_t n = 180000;
  char *s = malloc(n + 1);
  if (!s) {
    fputs("alloc failed\n", stderr);
    return 1;
  }
  memset(s, 'a', n);
  s[n] = '\0';

  const size_t len = strlen(s);
  unsigned long long sum = 0;
  for (size_t i = 0; i < len; i++) {
    sum += (unsigned char)s[i];
  }

  printf("%zu\n", n);
  printf("%llu\n", sum);
  free(s);
  return 0;
}
