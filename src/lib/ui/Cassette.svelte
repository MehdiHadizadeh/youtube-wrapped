<script lang="ts">
  let { label = "My year on YouTube", spinning = false, rewinding = false }: { label?: string; spinning?: boolean; rewinding?: boolean } = $props();
</script>

<svg class="cassette" class:spinning class:rewinding viewBox="0 0 262 160" role="img" aria-label="A VHS tape labelled {label}">
  <rect x="0" y="0" width="262" height="160" rx="8" fill="#0c0c10" />
  <rect x="0" y="146" width="262" height="14" rx="0" fill="#16161c" />
  <rect x="14" y="12" width="234" height="44" rx="3" fill="#f7f7f2" />
  <rect x="14" y="48" width="234" height="3" fill="#ff5b14" />
  <text x="24" y="40" font-family="Gochi Hand, Vazirmatn Variable, cursive" font-size="21" fill="#0c0c10">{label}</text>
  <rect x="44" y="70" width="174" height="66" rx="6" fill="#1b1b22" />
  <rect x="104" y="98" width="54" height="12" rx="2" fill="#3a2a1a" />
  <g class="reel big">
    <circle cx="86" cy="103" r="24" fill="#2c2c34" />
    <circle cx="86" cy="103" r="9" fill="#f7f7f2" />
    <path d="M86 94v-8M86 112v8M77 103h-8M95 103h8" stroke="#f7f7f2" stroke-width="3" stroke-linecap="round" />
  </g>
  <g class="reel small">
    <circle cx="176" cy="103" r="15" fill="#2c2c34" />
    <circle cx="176" cy="103" r="9" fill="#f7f7f2" />
    <path d="M176 94v-6M176 112v6M167 103h-6M185 103h6" stroke="#f7f7f2" stroke-width="3" stroke-linecap="round" />
  </g>
</svg>

<style>
  .cassette { width: 100%; height: auto; display: block; filter: drop-shadow(0 14px 22px rgb(0 0 0 / 0.35)); }
  .reel { transform-box: fill-box; transform-origin: center; }
  @media (prefers-reduced-motion: no-preference) {
    .spinning .reel { animation: spin 1.4s linear infinite; }
    .spinning .reel.small { animation-duration: 0.9s; }
    .rewinding .reel { animation: spin 0.35s linear infinite reverse; }
  }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>
