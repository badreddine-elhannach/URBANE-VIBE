export function renderAccessorySvg(variant, accentColor = '#141416') {
  const lower = accentColor.toLowerCase();
  const isAcid = lower === '#a3ff12';
  const isDefaultDark = lower === '#141416' || lower === '#18181b' || lower === '#111113';
  const strokeAccent = isAcid ? '#A3FF12' : isDefaultDark ? '#52525B' : accentColor;
  const bodyTone = isDefaultDark || isAcid ? '#18181D' : accentColor;

  if (variant === 'cap') {
    return `<svg viewBox="0 0 400 300" class="product-visual-img" role="img" aria-label="6-Panel Ballistic Nylon Cap">
      <defs><radialGradient id="capGlow" cx="50%" cy="45%" r="55%"><stop offset="0%" stop-color="#27272E"/><stop offset="100%" stop-color="#0E0E11"/></radialGradient></defs>
      <rect width="400" height="300" fill="url(#capGlow)"/>
      <ellipse cx="200" cy="222" rx="110" ry="14" fill="#000" opacity="0.55"/>
      <path d="M118 174 C118 106, 165 78, 204 78 C252 78, 286 112, 286 168 L118 174 Z" fill="${bodyTone}" stroke="#3F3F46" stroke-width="1.5"/>
      <path d="M204 78 C186 112, 182 142, 182 172" fill="none" stroke="${strokeAccent}" stroke-width="1.2" ${isAcid ? 'stroke-dasharray="4 3"' : ''}/>
      <path d="M204 78 C222 110, 232 140, 234 170" fill="none" stroke="#2E2E36" stroke-width="1.2"/>
      <circle cx="204" cy="78" r="4" fill="#27272A" stroke="${strokeAccent}" stroke-width="1"/>
      <path d="M118 172 C82 176, 66 190, 74 202 C96 212, 152 204, 198 190 C235 179, 272 174, 286 168 C250 170, 174 171, 118 172 Z" fill="#111114" stroke="${strokeAccent}" stroke-width="1.4"/>
      <rect x="148" y="138" width="22" height="10" rx="1" fill="#09090B" stroke="${strokeAccent}" stroke-width="1"/>
      <text x="159" y="146" text-anchor="middle" fill="${isAcid ? '#A3FF12' : '#E4E4E7'}" font-size="6.5" font-weight="700" font-family="monospace">UV</text>
    </svg>`;
  }

  if (variant === 'bag') {
    return `<svg viewBox="0 0 400 300" class="product-visual-img" role="img" aria-label="Modular Ripstop Crossbody Bag">
      <defs><radialGradient id="bagGlow" cx="50%" cy="45%" r="55%"><stop offset="0%" stop-color="#26262C"/><stop offset="100%" stop-color="#0E0E11"/></radialGradient></defs>
      <rect width="400" height="300" fill="url(#bagGlow)"/>
      <ellipse cx="200" cy="240" rx="108" ry="12" fill="#000" opacity="0.6"/>
      <path d="M118 112 C98 76, 134 46, 200 46 C266 46, 302 76, 282 112" fill="none" stroke="#222228" stroke-width="14"/>
      <rect x="104" y="96" width="192" height="128" rx="10" fill="${bodyTone}" stroke="#3F3F46" stroke-width="1.5"/>
      <line x1="118" y1="114" x2="282" y2="114" stroke="#09090B" stroke-width="4"/>
      <rect x="256" y="110" width="14" height="8" rx="1" fill="${isAcid ? '#A3FF12' : '#A1A1AA'}"/>
      <rect x="122" y="130" width="156" height="74" rx="6" fill="#121216" stroke="#2E2E36" stroke-width="1.2"/>
      <rect x="184" y="168" width="32" height="24" rx="3" fill="#09090B" stroke="${strokeAccent}" stroke-width="1.5"/>
      <line x1="190" y1="180" x2="210" y2="180" stroke="${isAcid ? '#A3FF12' : '#D4D4D8'}" stroke-width="2"/>
      <text x="266" y="196" text-anchor="end" fill="#71717A" font-size="8" font-family="monospace" letter-spacing="1.5">1000D</text>
    </svg>`;
  }

  if (variant === 'eyewear') {
    return `<svg viewBox="0 0 400 300" class="product-visual-img" role="img" aria-label="Monolith Acetate Sunglasses">
      <defs><radialGradient id="eyeGlow" cx="50%" cy="48%" r="55%"><stop offset="0%" stop-color="#26262C"/><stop offset="100%" stop-color="#0E0E11"/></radialGradient></defs>
      <rect width="400" height="300" fill="url(#eyeGlow)"/>
      <ellipse cx="200" cy="212" rx="126" ry="12" fill="#000" opacity="0.55"/>
      <path d="M68 124 H184 L196 140 H204 L216 124 H332 V176 C332 190, 316 196, 294 196 H232 C214 196, 206 184, 204 164 H196 C194 184, 186 196, 168 196 H106 C84 196, 68 190, 68 176 Z" fill="${bodyTone}" stroke="#3F3F46" stroke-width="2"/>
      <rect x="82" y="135" width="96" height="48" rx="6" fill="#09090B" stroke="${strokeAccent}" stroke-width="1.2"/>
      <rect x="222" y="135" width="96" height="48" rx="6" fill="#09090B" stroke="${strokeAccent}" stroke-width="1.2"/>
      <rect x="70" y="134" width="6" height="14" fill="${isAcid ? '#A3FF12' : strokeAccent}"/>
      <rect x="324" y="134" width="6" height="14" fill="${isAcid ? '#A3FF12' : strokeAccent}"/>
    </svg>`;
  }

  if (variant === 'bottle') {
    return `<svg viewBox="0 0 400 300" class="product-visual-img" role="img" aria-label="Anodized Vacuum Flask 750ml">
      <defs><radialGradient id="bottleGlow" cx="50%" cy="48%" r="55%"><stop offset="0%" stop-color="#27272D"/><stop offset="100%" stop-color="#0E0E11"/></radialGradient></defs>
      <rect width="400" height="300" fill="url(#bottleGlow)"/>
      <ellipse cx="200" cy="252" rx="64" ry="10" fill="#000" opacity="0.6"/>
      <circle cx="200" cy="54" r="14" fill="none" stroke="${strokeAccent}" stroke-width="4"/>
      <rect x="176" y="62" width="48" height="26" rx="3" fill="#27272A" stroke="#52525B" stroke-width="1.5"/>
      <path d="M174 88 L160 112 H240 L226 88 Z" fill="#18181D" stroke="#3F3F46" stroke-width="1.2"/>
      <rect x="160" y="112" width="80" height="134" rx="8" fill="${bodyTone}" stroke="#3F3F46" stroke-width="1.5"/>
      <rect x="160" y="132" width="80" height="5" fill="${strokeAccent}"/>
      <text x="200" y="188" text-anchor="middle" fill="#E4E4E7" font-size="10" font-family="sans-serif" font-weight="700" letter-spacing="3">UV-750</text>
    </svg>`;
  }

  if (variant === 'beanie') {
    return `<svg viewBox="0 0 400 300" class="product-visual-img" role="img" aria-label="Heavyweight Ribbed Studio Beanie">
      <defs><radialGradient id="beanieGlow" cx="50%" cy="48%" r="55%"><stop offset="0%" stop-color="#26262C"/><stop offset="100%" stop-color="#0E0E11"/></radialGradient></defs>
      <rect width="400" height="300" fill="url(#beanieGlow)"/>
      <ellipse cx="200" cy="230" rx="96" ry="12" fill="#000" opacity="0.58"/>
      <path d="M116 176 C116 96, 152 68, 200 68 C248 68, 284 96, 284 176 Z" fill="${bodyTone}" stroke="#3F3F46" stroke-width="1.5"/>
      <rect x="110" y="166" width="180" height="54" rx="10" fill="${bodyTone}" stroke="#3F3F46" stroke-width="1.6"/>
      <rect x="224" y="184" width="32" height="16" rx="2" fill="#09090B" stroke="${strokeAccent}" stroke-width="1.2"/>
      <text x="240" y="195" text-anchor="middle" fill="${isAcid ? '#A3FF12' : '#E4E4E7'}" font-size="7" font-family="monospace" font-weight="700">UV</text>
    </svg>`;
  }

  return `<svg viewBox="0 0 400 300" class="product-visual-img" role="img" aria-label="Stealth Matte Chronograph Watch">
    <defs><radialGradient id="watchGlow" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#26262C"/><stop offset="100%" stop-color="#0E0E11"/></radialGradient></defs>
    <rect width="400" height="300" fill="url(#watchGlow)"/>
    <rect x="170" y="20" width="60" height="72" rx="4" fill="#141418" stroke="#27272A" stroke-width="1.2"/>
    <rect x="170" y="208" width="60" height="72" rx="4" fill="#141418" stroke="#27272A" stroke-width="1.2"/>
    <circle cx="200" cy="150" r="66" fill="${bodyTone}" stroke="#3F3F46" stroke-width="2"/>
    <circle cx="200" cy="150" r="56" fill="#0B0B0D" stroke="#27272A" stroke-width="1.5"/>
    <circle cx="182" cy="162" r="14" fill="#121215" stroke="#27272A" stroke-width="1"/>
    <circle cx="218" cy="162" r="14" fill="#121215" stroke="#27272A" stroke-width="1"/>
    <text x="200" y="126" text-anchor="middle" fill="#A1A1AA" font-size="6" font-family="sans-serif" letter-spacing="1.6">URBAN VIBE</text>
    <line x1="200" y1="150" x2="178" y2="124" stroke="#F4F4F5" stroke-width="3" stroke-linecap="round"/>
    <line x1="200" y1="150" x2="232" y2="132" stroke="#F4F4F5" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="200" y1="164" x2="200" y2="104" stroke="${isAcid ? '#A3FF12' : strokeAccent}" stroke-width="1.4"/>
    <circle cx="200" cy="150" r="3.5" fill="#A3FF12"/>
  </svg>`;
}
