# Local web fonts

- Pretendard Variable **1.3.9**: official 92 WOFF2 dynamic subsets, with the original `unicode-range`, weight range and `font-display: swap` declarations. Source: <https://github.com/orioncactus/pretendard/tree/v1.3.9>. License: `pretendard-v1.3.9/LICENSE` (SIL OFL 1.1).
- Tossface: official 12 WOFF2 subsets from <https://github.com/toss/tossface/tree/main/dist>, downloaded 2026-12-02. Original glyphs and Unicode ranges are retained. License: `tossface/LICENSE`.

Copyright (c) 2021 Kil Hyung-jin, with Reserved Font Name Pretendard.
Copyright (c) 2022, 2023 Viva Republica, with Reserved Font Name Tossface.

The declarations are bundled through `app/pretendard-local.css` and `app/tossface-local.css`. Browsers fetch only the subsets needed for text on the page; these fonts are not all preloaded. The supported browsers use WOFF2, so the older WOFF fallback was omitted. No font binaries were modified.

Keeping the official Unicode subset declarations, rather than combining them into a single `next/font/local` file, preserves Korean selective downloading and existing text metrics. Tossface remains available for the existing emoji and user-authored content, without adding an external CSS request or changing emoji appearance.
