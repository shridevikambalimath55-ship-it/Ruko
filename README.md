# Ruko — Integrated Upgrade (Original UI + Phase 3/4 Improvements)

This package preserves the original Ruko React/Vite interface and integrates changes into the same application.

## Run locally
1. Extract the ZIP.
2. Open the extracted folder in VS Code.
3. In Terminal, run `npm install`.
4. Run `npm run dev`.
5. Open the local URL printed by Vite.

## Included
- Original dashboard, scripted scam and genuine demos, risk panel, trusted-contact flow, activity logs, Kannada elements and UI.
- Expanded 10-case rule-based test suite with actual execution, expected/actual signal comparison, pass/fail, and pass-rate summary.
- Mic test no longer blocked by Demo Mode; uses browser speech recognition only, not cellular call interception.
- Protective OTP phrases are suppressed from OTP signal matching; Aadhaar mentions alone no longer trigger detection signals.
- Safety warning panel and trusted-contact action retained.

## Important limitations
This remains a keyword/rule-based prototype. Tests are small scripted checks, not evidence of real-world accuracy. Browser speech recognition is not real cellular-call monitoring. The app does not automatically contact banks or authorities.

## Build
Run `npm run build` to check the build locally after dependencies are installed.
