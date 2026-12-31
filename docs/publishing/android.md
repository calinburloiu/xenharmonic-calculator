# Publishing the Android app

For the owner. **The Android project doesn't exist yet**: the issue that adds it adds the commands to this guide. Google's
pages were read on 2026-12-31.

1. **Account**: register in the [Play Console](https://support.google.com/googleplay/android-developer/answer/6112435), 25
   USD once, with an identity check.
2. **A real phone**: new personal accounts must
   [verify a physical Android phone](https://support.google.com/googleplay/android-developer/answer/14316361) with
   Android 10 or newer, in the Play Console app. A borrowed one is enough; an emulator isn't.
3. **[Create the app](https://support.google.com/googleplay/android-developer/answer/9859152)**. The package name can never
   be changed or used again.
4. **Signing**: create an [upload key](https://developer.android.com/studio/publish/app-signing), and use Play App
   Signing, where Google keeps the key that signs the app for users. Never commit the upload key or its passwords. Keep a
   backup outside the repository, and write here where it is. If it is lost, ask for a reset in the Play Console.
5. **Build** an Android App Bundle (AAB), with a higher `versionCode` for each upload. New apps must
   [target API 36 or higher](https://support.google.com/googleplay/android-developer/answer/11926878); Capacitor 9 targets
   37.
6. **Settle the license of the names** with [the mail to the wiki](xen-wiki-permission.md), before anything is public.
7. **Listing**: the texts can come from the [App Store listing](app-store-listing.md), except what is about Apple.
   - A short description of at most 80 characters.
   - [Images](https://support.google.com/googleplay/android-developer/answer/9866151): an icon of 512 × 512, a feature
     graphic of 1024 × 500, and at least 2 screenshots, taken on Android.
   - [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469): also apps that collect
     nothing have to fill it in, with a link to the [privacy policy](../../PRIVACY.md).
8. **Closed test**: new personal accounts need
   [12 testers for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465). Then apply
   for production access, whose review usually takes up to 7 days.
9. **[Release](https://support.google.com/googleplay/android-developer/answer/9859348)** to production.

## Without Google Play

Share an APK, for example in a GitHub release. Google is introducing
[developer verification](https://developer.android.com/developer-verification) for this, too. On 2026-12-31 it didn't
apply yet to an APK that users install themselves, but it is to be extended to the whole world in 2027. Check what applies
then.
