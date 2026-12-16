const fs = require('fs');
const path = require('path');
const {
  createRunOncePlugin,
  IOSConfig,
  WarningAggregator,
  withAppBuildGradle,
  withPodfile,
  withXcodeProject,
} = require('expo/config-plugins');

const pkg = require('./package.json');

// the Android plugins of the Adjust SDK must have the same version as the native Android SDK
const ADJUST_ANDROID_SDK_VERSION = (() => {
  const gradle = fs.readFileSync(path.join(__dirname, 'android/build.gradle'), 'utf8');
  const match = gradle.match(/com\.adjust\.sdk:adjust-android:([0-9.]+)/);
  if (!match) {
    throw new Error('react-native-adjust: cannot read the native Android SDK version');
  }
  return match[1];
})();

// with CocoaPods, the native iOS SDK is taken from its repository at this version
const ADJUST_IOS_SDK_VERSION = (() => {
  const podspec = fs.readFileSync(path.join(__dirname, 'react-native-adjust.podspec'), 'utf8');
  const match = podspec.match(/ADJUST_IOS_SDK_VERSION\s*=\s*'([0-9.]+)'/);
  if (!match) {
    throw new Error('react-native-adjust: cannot read the native iOS SDK version');
  }
  return match[1];
})();

// optional system frameworks the native iOS SDK uses when they are linked to the app
const IOS_FRAMEWORKS = [
  'AdServices.framework',
  'AdSupport.framework',
  'AppTrackingTransparency.framework',
  'StoreKit.framework',
];

// adds lines right after the line that matches the anchor, between markers,
// so that running the plugin again replaces the lines instead of adding them twice
const mergeLines = (src, tag, lines, anchor, comment) => {
  const begin = `${comment} @generated begin ${tag}`;
  const end = `${comment} @generated end ${tag}`;
  const existing = new RegExp(`\\n[^\\n]*${escapeRegExp(begin)}[\\s\\S]*?${escapeRegExp(end)}[^\\n]*`);
  const cleanSrc = src.replace(existing, '');
  if (lines.length === 0) {
    return cleanSrc;
  }
  const match = cleanSrc.match(anchor);
  if (!match) {
    throw new Error(`react-native-adjust: cannot find where to add "${tag}"`);
  }
  let lineEnd = cleanSrc.indexOf('\n', match.index + match[0].length);
  if (lineEnd === -1) {
    lineEnd = cleanSrc.length;
  }
  const block = [begin, ...lines, end].join('\n');
  return `${cleanSrc.slice(0, lineEnd)}\n${block}${cleanSrc.slice(lineEnd)}`;
};

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const withIosFrameworks = (config) => {
  return withXcodeProject(config, (config) => {
    const project = config.modResults;
    const target = IOSConfig.XcodeUtils.getApplicationNativeTarget({
      project,
      projectName: config.modRequest.projectName,
    });
    for (const framework of IOS_FRAMEWORKS) {
      project.addFramework(framework, { target: target.uuid, weak: true });
    }
    return config;
  });
};

// the Podfile flags have to be set before the target block, so they go right after the first line of the Podfile
const withPodfileFlags = (config, { useSwiftPackageManager, useGoogleOdmPlugin }) => {
  return withPodfile(config, (config) => {
    const lines = [];
    if (!useSwiftPackageManager) {
      // the native iOS SDK is a Swift package by default; with CocoaPods it has to come from
      // its repository, because CocoaPods trunk is read-only and has no version after 5.8.2
      lines.push('$RNAdjustUseSPM = false');
      lines.push(`pod 'Adjust', :git => 'https://github.com/adjust/ios_sdk.git', :tag => 'v${ADJUST_IOS_SDK_VERSION}'`);
    }
    if (useGoogleOdmPlugin) {
      lines.push('$RNAdjustUseGoogleOdmPlugin = true');
    }
    config.modResults.contents = mergeLines(config.modResults.contents, 'react-native-adjust', lines, /^.*$/m, '#');
    return config;
  });
};

const withAndroidDependencies = (config, { metaInstallReferrer }) => {
  return withAppBuildGradle(config, (config) => {
    const isKotlin = config.modResults.language === 'kt';
    const dependencies = [
      'com.google.android.gms:play-services-ads-identifier:18.1.0',
      'com.android.installreferrer:installreferrer:2.2',
    ];
    if (metaInstallReferrer) {
      dependencies.push(`com.adjust.sdk:adjust-android-meta-referrer:${ADJUST_ANDROID_SDK_VERSION}`);
    }
    const lines = dependencies.map((dependency) =>
      isKotlin ? `    implementation("${dependency}")` : `    implementation '${dependency}'`
    );
    config.modResults.contents = mergeLines(
      config.modResults.contents,
      'react-native-adjust',
      lines,
      /^dependencies\s*\{/m,
      '//'
    );
    return config;
  });
};

// Expo reads the app config several times during one prebuild, so each warning is shown only once
const shownWarnings = new Set();
const warnOnce = (platform, message) => {
  const key = `${platform}: ${message}`;
  if (!shownWarnings.has(key)) {
    shownWarnings.add(key);
    const addWarning = platform === 'ios' ? WarningAggregator.addWarningIOS : WarningAggregator.addWarningAndroid;
    addWarning('react-native-adjust', message);
  }
};

// options of the community plugin that SDK v5 doesn't need anymore
const warnAboutOldOptions = (props) => {
  // "sdkSignature" had one library path per platform, so the warning is shown for each platform that has one
  const sdkSignature = props.sdkSignature || {};
  const signatureLibraries = { android: 'aar', ios: 'xcframework' };
  for (const platform of Object.keys(signatureLibraries)) {
    if (sdkSignature[platform]) {
      warnOnce(platform, `The "sdkSignature" option is not needed anymore, the Adjust SDK v5 contains the signature library. Remove the option and the ${signatureLibraries[platform]} file.`);
    }
  }
  if (props.targetAndroid12) {
    warnOnce('android', 'The "targetAndroid12" option is not needed anymore, the Adjust SDK adds the AD_ID permission by itself. Remove the option.');
  }
};

const withAdjust = (config, props = {}) => {
  warnAboutOldOptions(props);

  config = withIosFrameworks(config);
  config = withPodfileFlags(config, {
    useSwiftPackageManager: props.useSwiftPackageManager !== false,
    useGoogleOdmPlugin: props.useGoogleOdmPlugin === true,
  });
  config = withAndroidDependencies(config, {
    metaInstallReferrer: props.metaInstallReferrer === true,
  });
  return config;
};

// "react-native-adjust" is also the name the community plugin @config-plugins/react-native-adjust
// runs under, so an app that still lists both gets the Adjust setup only once
module.exports = createRunOncePlugin(withAdjust, 'react-native-adjust', pkg.version);
