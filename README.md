# Window 1.1.0 Android preview

Install Window-preview-1.1.0.apk from the [GitHub prerelease](https://github.com/p1yush-exe/Window/releases/tag/preview-1.1.0) on Android 7 or newer. Window Preview installs separately from Window.

Tap the storefront, then browse cards and switch roles with the top-right arrows. Tap Preview for the card studio and sample shop. Swipes, chats, stock and styling use local sample data and reset when you reload the app. Real accounts, orders and payments are disabled.

## Build the sample

Use Node 22 and pnpm in the code directory. Run pnpm install --frozen-lockfile and pnpm run build:preview. Serve dist-preview at the site root with an index.html fallback.

For Android use JDK 21 and Android SDK 36. Set WINDOW_PREVIEW=1, run pnpm exec cap sync android, then run the Gradle wrapper with -PwindowPreview assembleDebug from code/android. Use both preview settings together in a separate checkout. Keep private signing credentials outside the repository.

The regular build requires a configured backend and operator details. This preview is for UI testing only.
