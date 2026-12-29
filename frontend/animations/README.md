# SkillSwap Lottie Animations

Drop your Lottie JSON animation file here as:

```
public/animations/skillswap.json
```

How it works:
- `public/index.html` checks for `/animations/skillswap.json` on load.
- If `skillswap.json` is present and valid, `<lottie-player>` automatically renders it in the Hero section.
- If `skillswap.json` is not yet uploaded, SkillSwap automatically displays the built-in animated SVG skill-network illustration (`Code`, `Design`, `Music`, `Video`, `Speaking`).

Recommended free Lottie animations from https://lottiefiles.com:
- Search for "online learning", "team collaboration", or "students connecting" and download the Lottie JSON as `skillswap.json`.
