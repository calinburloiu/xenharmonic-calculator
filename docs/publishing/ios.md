# Publishing the iPhone app

For the owner. Apple's pages were read on 2026-12-31.

1. **Enroll** in the [Apple Developer Program](https://developer.apple.com/programs/enroll/): 99 USD a year, or the local
   price. In [the Apple Developer app](https://developer.apple.com/help/account/membership/enrolling-in-the-app/) it
   renews automatically. It needs two-factor authentication, your legal name, which the store shows as the seller, and
   possibly a photo ID.
2. **Settle the license of the names** with [the mail to the wiki](xen-wiki-permission.md), before submitting.
3. **Signing**: in Xcode, open `ios/App/App.xcodeproj`, the target **App**, **Signing & Capabilities**, and choose the paid
   team. Its ID can differ from `DEVELOPMENT_TEAM` in the project; if so, commit the new one.
4. **App record**: first accept the latest agreement in App Store Connect, under Business. Then
   [add a new app](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/) with the
   bundle ID `org.calinburloiu.xenharmoniccalculator`. The SKU is an ID of your choice that users don't see. The record
   has to exist before the first upload.
5. **EU**: declare the
   [trader status](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/).
   Apple asks for it even from those who don't distribute in the EU. The address, phone number and email of a trader are
   public. A hobbyist without commercial intent may not be a trader; you decide.
6. **Build**:
   1. Raise `CURRENT_PROJECT_VERSION` in the Xcode project (**General > Identity > Build**) for each upload. For a new
      version, also change `version` in `package.json` and `MARKETING_VERSION`: a test fails if they differ.
   2. `npm ci`, then `npm run ios:sync`.
   3. In Xcode, choose **Any iOS Device** at the top, then **Product > Archive**. The Organizer opens with the archive.
   4. **Validate App** finds problems before the upload. Then **Distribute App > App Store Connect > Distribute**.

   See [Creating an archive](https://developer.apple.com/documentation/xcode/creating-an-archive-of-your-app),
   [Distributing your app](https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases)
   and [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/).
7. **[TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)**: when the
   build has been processed, try it on your iPhone. A build can be tested for 90 days. External testers may need a
   review.
8. **Listing**: enter the [texts and answers](app-store-listing.md) and the [screenshots](#screenshots). Apple describes
   the [texts](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/)
   and the [privacy answers](https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy/).
   The Support URL is still open.
9. **[Submit](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app/)**: read
   the [guidelines](https://developer.apple.com/app-store/review/guidelines/), choose the build, then **Add for Review**
   and **Submit for Review**.
10. **Once it is in the App Store**: change "Install it on an iPhone from Xcode" in the [README](../../README.md), which
    says that the app isn't in the App Store, and link to the store.
11. **Later versions**: in the app record,
    [add the new version](https://developer.apple.com/help/app-store-connect/update-your-app/create-a-new-version/).
    Then do steps 6 to 9 again. The listing now also needs **What's New in this Version**: what has changed, in at most
    4000 characters. Before each version, look at the
    [upcoming requirements](https://developer.apple.com/news/upcoming-requirements/) and
    [Submitting](https://developer.apple.com/app-store/submitting/). From April 2027:
    - Builds need the iOS 27 SDK, and must target iOS 15 or later. Ours has both, with Xcode 27.
    - Apps built with the iOS 27.1 SDK or later need screenshots for iPhone Duo, which we don't have yet.

The Paid Apps Agreement, banking and tax forms are only for paid apps.

## Screenshots

[`screenshots/`](screenshots/) has five for iPhone (1206 × 2622) and five for iPad (2064 × 2752), in the order of their
numbers. App Store Connect scales these two sizes for the other devices, except iPhone Duo: see the
[specification](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/).

`npm run ios:screenshots` takes them again, in about 5 minutes. It creates simulators and deletes them afterwards. What
the app shows is in `scripts/store-screenshots.ts`. It opens a line in some of them with
[Maestro](../architecture/tooling.md#testing-the-iphone-app), which needs Java 17 or newer.

Those of From Ratio and Operations show names from the Xenharmonic Wiki, so these images are under
[CC BY-NC-SA 4.0](../../data/xen-wiki/README.md#license). If the app ships without the names, take all of them again.
