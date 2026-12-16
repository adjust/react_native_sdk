/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 * @flow strict-local
 */

import React, { useEffect } from 'react';
import {
  LogBox,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  View,
  Text,
  NativeEventEmitter,
  NativeModules,
  Platform,
} from 'react-native';
import {
  CommandExecutor
} from './command_executor.js';
import {
  Adjust
} from 'react-native-adjust';

var urlOverwrite = "";
var ipAddress = "192.168.21.190";
if (Platform.OS === "android") {
  urlOverwrite = "https://" + ipAddress + ":8443";
} else if (Platform.OS === "ios") {
  urlOverwrite = "http://" + ipAddress + ":8080";
}
var controlUrl = "ws://" + ipAddress + ":1987";

// SafeAreaView keeps the title below the notch without an extra dependency in the test app;
// its deprecation notice would otherwise cover the bottom of the screen in debug builds
LogBox.ignoreLogs(['SafeAreaView has been deprecated']);

const App: () => React$Node = () => {
  // the test session starts by itself when the app opens
  useEffect(() => {
    const AdjustSdkTest = NativeModules.AdjustSdkTest;

    let AdjustSdkTestEmitter = null;
    if (Platform.OS === "android") {
      AdjustSdkTestEmitter = new NativeEventEmitter(NativeModules.AdjustSdkTest);
    } else if (Platform.OS === "ios") {
      AdjustSdkTestEmitter = new NativeEventEmitter(NativeModules.ASTEventEmitter);
    }

    // AdjustSdkTest.addTestDirectory("deeplink");
    // AdjustSdkTest.addTest("Test_StoreInfo_valid_string");
    Adjust.getSdkVersion(function (sdkVersion) {
      AdjustSdkTest.startTestSession(urlOverwrite, controlUrl, sdkVersion);
    });

    const commandExecutor = new CommandExecutor(urlOverwrite);
    const emitterSubscription = AdjustSdkTestEmitter.addListener('command', (json) => {
      const className = json["className"];
      const functionName = json["functionName"];
      const params = json["params"];
      const order = json["order"];
      commandExecutor.scheduleCommand(className, functionName, params, order);
    });

    return () => emitterSubscription.remove();
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1B2951" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Adjust Test App</Text>
        </View>
        <View style={styles.content}>
          <View style={styles.appIcon}>
            <Text style={styles.iconText}>🧪</Text>
          </View>
          <Text style={styles.title}>Test Session</Text>
          <Text style={styles.description}>Test session is running</Text>

          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>Connection Info</Text>
            <InfoRow label="Platform" value={Platform.OS === "android" ? "Android" : "iOS"} />
            <InfoRow label="Test URL" value={urlOverwrite} />
            <InfoRow label="Control URL" value={controlUrl} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
};

const InfoRow = ({ label, value }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}:</Text>
    <Text style={styles.infoValue}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1B2951',
  },
  safeArea: {
    flex: 1,
    // SafeAreaView does nothing on Android
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
  },
  header: {
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: 'white',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  appIcon: {
    width: 80,
    height: 80,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
  },
  iconText: {
    fontSize: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 8,
  },
  description: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    marginBottom: 40,
  },
  infoCard: {
    alignSelf: 'stretch',
    padding: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: 'row',
    paddingVertical: 2,
  },
  infoLabel: {
    width: 90,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  infoValue: {
    flex: 1,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
  },
});

export default App;
