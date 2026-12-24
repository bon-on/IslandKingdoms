// Small illustrated enamel badges for the discovery tree.
function discoveryLabel(key, d) {
  const symbols = {
    tools:
      '<path d="M13 49L43 15M16 16L49 49" stroke="#ca8347" stroke-width="7"/><path fill="#b9e3ec" d="M25 11Q44 6 54 29L43 24L37 18Z M8 18L20 6L30 16L18 28Z"/>',
    sailing:
      '<circle cx="32" cy="32" r="22" fill="#f9dc90"/><circle cx="32" cy="32" r="17" fill="#e1f5eb"/><path fill="#ea6441" d="M44 14L36 36L20 50L28 28Z"/><path fill="#22628c" d="M20 50L28 28L36 36Z"/>',
    beacon:
      '<path fill="#ffda66" d="M25 20L4 13V29ZM39 20L60 13V29Z"/><path fill="ivory" d="M22 52L27 19H37L42 52Z"/><path fill="#df573c" d="M20 17L32 7L44 17ZM25 31L39 26L40 35L24 40Z"/><path stroke="#f9b33c" stroke-width="5" d="M18 53H46"/>',
    irrigation:
      '<path fill="#63dbff" d="M32 6Q-5 49 32 55Q69 49 32 6Z"/><path fill="none" stroke="white" stroke-width="4" d="M21 35Q19 44 28 46"/>',
    masonry:
      '<path fill="#e9bd88" d="M9 18H32V32H9ZM32 18H55V32H32ZM6 32H21V47H6ZM21 32H44V47H21ZM44 32H58V47H44Z"/>',
    guilds:
      '<path fill="#ffd980" d="M12 22H52V51H12Z"/><path fill="#ee6949" d="M13 12H51L58 27H6Z"/><path stroke="ivory" stroke-width="7" d="M24 14L21 26M40 14L43 26"/><path fill="#855032" d="M26 35H38V51H26Z"/>',
    forestry:
      '<path stroke="#d6a05f" stroke-width="7" d="M32 32V54"/><path fill="#71d58b" d="M32 5L14 30H21L9 44H55L43 30H50Z"/>',
    charter:
      '<path fill="#fff1bc" d="M13 9H51V49H13Z"/><path stroke="#ab7343" stroke-width="3" d="M21 19H43M21 26H39M21 33H32"/><path fill="#f05c44" d="M36 43L34 58L42 53L50 58L48 43Z"/><circle cx="42" cy="41" r="8" fill="#ffa73a"/>',
  };
  const row = document.createElement("div");
  row.className = "discovery";
  row.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 64 64" stroke="#243d4c" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' +
    symbols[key] +
    "</svg><div><strong></strong><span></span></div>";
  row.querySelector("strong").textContent = d.name;
  row.querySelector("span").textContent = d.desc;
  document.getElementById("content").append(row);
}
