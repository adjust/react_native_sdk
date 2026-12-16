'use strict';
let {
    NativeModules
} = require('react-native');
import { Platform } from 'react-native';
import {
    Adjust,
    AdjustEvent,
    AdjustConfig,
    AdjustAppStoreSubscription,
    AdjustPlayStoreSubscription,
    AdjustThirdPartySharing,
    AdjustAdRevenue,
    AdjustAppStorePurchase,
    AdjustPlayStorePurchase,
    AdjustDeeplink,
    AdjustStoreInfo
} from 'react-native-adjust';
import { AdjustTestOptions } from './test_options.js';
const AdjustSdkTest = NativeModules.AdjustSdkTest;

/* 
 * A note on scheduling:
 *
 * Callbacks sent from Java -> Javascript through PluginResult are by nature not ordered.
 *  scheduleCommand(command) tries to receive commands and schedule them in an array (this.savedCommand)
 *  that would be executed based on what `this.nextToSendCounter` specifies.
 * 
 * Sorting mechanism goes as follows
 * - When receiving a new command...
 *   * if the new command is in order, send it immediately.
 *   * If the new command is not in order
 *     * Store it in a list
 *     * Check the list if it contains the next command to send
 * - After sending a command...
 *     * Check the list if it contains the next command to send
 * 
 * So this system is rechecking the list for items to send on two events:
 * - When a new not-in-order object is added.
 * - After a successful send
 */

// A wrapper for a command received from test server
function AdjustCommand(functionName, params, order) {
    this.functionName = functionName;
    this.params = params;
    this.order = order;
};

export function CommandExecutor(urlOverwrite) {
    this.adjustCommandExecutor = new AdjustCommandExecutor(urlOverwrite);
};

CommandExecutor.prototype.scheduleCommand = function(className, functionName, params, order) {
    switch (className) {
        case 'Adjust':
            var command = new AdjustCommand(functionName, params, order);
            this.adjustCommandExecutor.scheduleCommand(command);
            break;
    }
};

function AdjustCommandExecutor(urlOverwrite) {
    this.urlOverwrite = urlOverwrite;
    this.baseUrl = urlOverwrite;
    this.gdprUrl = urlOverwrite;
    this.subscriptionUrl = urlOverwrite;
    this.purchaseVerificationUrl = urlOverwrite;
    this.extraPath = null;
    this.basePath = null;
    this.gdprPath = null;
    this.subscriptionPath = null;
    this.purchaseVerificationPath = null;
    this.savedEvents = {};
    this.savedConfigs = {};
    this.savedCommands = [];
    this.nextToSendCounter = 0;
};

// First point of entry for scheduling commands. Takes a 'AdjustCommand {command}' parameter
AdjustCommandExecutor.prototype.scheduleCommand = function(command) {
    // If the command is in order, send in immediately
    if (command.order === this.nextToSendCounter) {
        this.executeCommand(command, -1);
        return;
    }

    // Not in order, schedule it
    this.savedCommands.push(command);

    // Recheck list
    this.checkList();
};

// Check the list of commands to see which one is in order
AdjustCommandExecutor.prototype.checkList = function() {
    for (var i = 0; i < this.savedCommands.length; i++) {
        var command = this.savedCommands[i];
        if (command.order === this.nextToSendCounter) {
            this.executeCommand(command, i);
            return;
        }
    }
};

// Execute the command. This will always be invoked either from:
//  - checkList() after scheduling a command
//  - scheduleCommand() only if the package was in order
//
// (AdjustCommand {command}) : The command to be executed
// (Number {idx})            : index of the command in the schedule list. -1 if it was sent directly
AdjustCommandExecutor.prototype.executeCommand = function(command, idx) {
    console.log(`[*] executeCommand(): ${JSON.stringify(command)}`);
    switch (command.functionName) {
        case 'testOptions': this.testOptions(command.params); break;
        case 'config': this.config(command.params); break;
        case 'start': this.start(command.params); break;
        case 'event': this.event(command.params); break;
        case 'trackEvent': this.trackEvent(command.params); break;
        case 'resume': this.resume(command.params); break;
        case 'pause': this.pause(command.params); break;
        case 'setEnabled': this.setEnabled(command.params); break;
        case 'setOfflineMode': this.setOfflineMode(command.params); break;
        case 'addGlobalCallbackParameter': this.addGlobalCallbackParameter(command.params); break;
        case 'addGlobalPartnerParameter': this.addGlobalPartnerParameter(command.params); break;
        case 'removeGlobalCallbackParameter': this.removeGlobalCallbackParameter(command.params); break;
        case 'removeGlobalPartnerParameter': this.removeGlobalPartnerParameter(command.params); break;
        case 'removeGlobalCallbackParameters': this.removeGlobalCallbackParameters(command.params); break;
        case 'removeGlobalPartnerParameters': this.removeGlobalPartnerParameters(command.params); break;
        case 'setPushToken': this.setPushToken(command.params); break;
        case 'openDeeplink': this.openDeeplink(command.params); break;
        case 'sendReferrer': this.sendReferrer(command.params); break;
        case 'gdprForgetMe': this.gdprForgetMe(command.params); break;
        case 'thirdPartySharing': this.trackThirdPartySharing(command.params); break;
        case 'measurementConsent': this.trackMeasurementConsent(command.params); break;
        case 'trackSubscription': this.trackAppStoreSubscription(command.params); break;
        case 'trackAdRevenue': this.trackAdRevenue(command.params); break;
        case 'verifyPurchase': this.verifyPurchase(command.params); break;
        case 'verifyTrack': this.verifyTrack(command.params); break;
        case 'processDeeplink': this.processDeeplink(command.params); break;
        case 'attributionGetter': this.attributionGetter(command.params); break;
        case 'adidGetter': this.adidGetter(command.params); break;
        case 'adidGetterWithTimeout': this.adidGetterWithTimeout(command.params); break;
        case 'attributionGetterWithTimeout': this.attributionGetterWithTimeout(command.params); break;
        case 'idfaGetter': this.idfaGetter(command.params); break;
        case 'idfvGetter': this.idfvGetter(command.params); break;
        case 'googleAdIdGetter': this.googleAdIdGetter(command.params); break;
        case 'amazonAdIdGetter': this.amazonAdIdGetter(command.params); break;
        case 'sdkVersionGetter': this.sdkVersionGetter(command.params); break;
        case 'getLastDeeplink' : this.getLastDeeplink(command.params); break;
        case 'tpsSettingsGetter': this.tpsSettingsGetter(command.params); break;
        case 'endFirstSessionDelay': this.endFirstSessionDelay(command.params); break;
        case 'coppaComplianceInDelay': this.coppaComplianceInDelay(command.params); break;
        case 'playStoreKidsComplianceInDelay': this.playStoreKidsComplianceInDelay(command.params); break;
        case 'externalDeviceIdInDelay': this.setExternalDeviceIdInDelay(command.params); break;
        case 'setExternalUserId': this.setExternalUserId(command.params); break;
        case 'removeExternalUserId': this.removeExternalUserId(command.params); break;
        case 'externalUserIdGetter': this.externalUserIdGetter(command.params); break;
    }

    this.nextToSendCounter++;

    // If idx != -1, it means it was not sent directly. Delete its instance from the scheduling array
    if (idx != -1) {
        this.savedCommands.splice(idx, 1);
    }

    // Recheck the list
    this.checkList();
};

AdjustCommandExecutor.prototype.testOptions = function(params) {
    var testOptions = new AdjustTestOptions();
    testOptions.testUrlOverwrite = this.urlOverwrite;
    testOptions.baseUrl = this.urlOverwrite;
    testOptions.gdprUrl = this.urlOverwrite;
    testOptions.subscriptionUrl = this.urlOverwrite;
    testOptions.purchaseVerificationUrl = this.urlOverwrite;

    if ('basePath' in params) {
        this.extraPath = getFirstParameterValue(params, 'basePath');
        this.basePath = getFirstParameterValue(params, 'basePath');
        this.gdprPath = getFirstParameterValue(params, 'basePath');
        this.subscriptionPath = getFirstParameterValue(params, 'basePath');
        this.purchaseVerificationPath = getFirstParameterValue(params, 'basePath');
    }
    if ('timerInterval' in params) {
        testOptions.timerIntervalInMilliseconds = getFirstParameterValue(params, 'timerInterval').toString();
    }
    if ('timerStart' in params) {
        testOptions.timerStartInMilliseconds = getFirstParameterValue(params, 'timerStart').toString();
    }
    if ('sessionInterval' in params) {
        testOptions.sessionIntervalInMilliseconds = getFirstParameterValue(params, 'sessionInterval').toString();
    }
    if ('subsessionInterval' in params) {
        testOptions.subsessionIntervalInMilliseconds = getFirstParameterValue(params, 'subsessionInterval').toString();
    }
    if ('noBackoffWait' in params) {
        testOptions.noBackoffWait = getFirstParameterValue(params, 'noBackoffWait').toString() === 'true';
    }
    if ('adServicesFrameworkEnabled' in params) {
        testOptions.adServicesFrameworkEnabled = getFirstParameterValue(params, 'adServicesFrameworkEnabled').toString() === 'true';
    }
    if ('attStatus' in params) {
        testOptions.attStatus = getFirstParameterValue(params, 'attStatus').toString();
    }
    if ('idfa' in params) {
        testOptions.idfa = getFirstParameterValue(params, 'idfa').toString();
    }
    if ('doNotIgnoreSystemLifecycleBootstrap' in params) {
        var doNotIgnoreSystemLifecycleBootstrap = getFirstParameterValue(params, 'doNotIgnoreSystemLifecycleBootstrap').toString() === 'true';
        if (doNotIgnoreSystemLifecycleBootstrap) {
            testOptions.ignoreSystemLifecycleBootstrap = false;
        }
    }
    var useTestConnectionOptions = false;
    if ('teardown' in params) {
        var teardownOptions = getValueFromKey(params, 'teardown');
        for (var i = 0; i < teardownOptions.length; i++) {
            var option = teardownOptions[i];

            if ('resetSdk' === option) {
                testOptions.teardown = true;
                testOptions.extraPath = this.extraPath;
                testOptions.basePath = this.extraPath;
                testOptions.gdprPath = this.extraPath;
                testOptions.subscriptionPath = this.extraPath;
                testOptions.purchaseVerificationPath = this.extraPath;
                testOptions.useTestConnectionOptions = true;
                useTestConnectionOptions = true;
                Adjust.teardown('test');
            }

            if ('deleteState' === option) {
                testOptions.deleteState = true;
            }

            if ('resetTest' === option) {
                this.savedEvents = {};
                this.savedConfigs = {};
                testOptions.timerIntervalInMilliseconds = (-1).toString();
                testOptions.timerStartInMilliseconds = (-1).toString();
                testOptions.sessionIntervalInMilliseconds = (-1).toString();
                testOptions.subsessionIntervalInMilliseconds = (-1).toString();
            }
            if ('sdk' === option) {
                testOptions.teardown = true;
                testOptions.extraPath = null;
                testOptions.basePath = null;
                testOptions.gdprPath = null;
                testOptions.subscriptionPath = null;
                testOptions.purchaseVerificationPath = null;
                testOptions.useTestConnectionOptions = false;
                Adjust.teardown('test');
            }
            if ('test' === option) {
                this.savedEvents = null;
                this.savedConfigs = null;
                testOptions.timerIntervalInMilliseconds = (-1).toString();
                testOptions.timerStartInMilliseconds = (-1).toString();
                testOptions.sessionIntervalInMilliseconds = (-1).toString();
                testOptions.subsessionIntervalInMilliseconds = (-1).toString();
            }
        }
    }

    Adjust.setTestOptions(testOptions);
    if (useTestConnectionOptions == true) {
        AdjustSdkTest.setTestConnectionOptions();
    }
};

AdjustCommandExecutor.prototype.config = function(params) {
    var configNumber = 0;
    if ('configName' in params) {
        var configName = getFirstParameterValue(params, 'configName');
        configNumber = parseInt(configName.substr(configName.length - 1))
    }

    var adjustConfig;
    if (configNumber in this.savedConfigs) {
        adjustConfig = this.savedConfigs[configNumber];
    } else {
        var environment = getFirstParameterValue(params, 'environment');
        var appToken = getFirstParameterValue(params, 'appToken');
        adjustConfig = new AdjustConfig(appToken, environment);
        adjustConfig.setLogLevel(AdjustConfig.LogLevelVerbose);
        this.savedConfigs[configNumber] = adjustConfig;
    }

    if ('logLevel' in params) {
        var logLevelS = getFirstParameterValue(params, 'logLevel');
        var logLevel = null;
        switch (logLevelS) {
            case 'verbose':
                logLevel = AdjustConfig.LogLevelVerbose;
                break;
            case 'debug':
                logLevel = AdjustConfig.LogLevelDebug;
                break;
            case 'info':
                logLevel = AdjustConfig.LogLevelInfo;
                break;
            case 'warn':
                logLevel = AdjustConfig.LogLevelWarn;
                break;
            case 'error':
                logLevel = AdjustConfig.LogLevelError;
                break;
            case 'assert':
                logLevel = AdjustConfig.LogLevelAssert;
                break;
            case 'suppress':
                logLevel = AdjustConfig.LogLevelSuppress;
                break;
        }

        adjustConfig.setLogLevel(logLevel);
    }

    if ('sdkPrefix' in params) {
        var sdkPrefix = getFirstParameterValue(params, 'sdkPrefix');
        adjustConfig.setSdkPrefix(sdkPrefix);
    }

    if ('defaultTracker' in params) {
        var defaultTracker = getFirstParameterValue(params, 'defaultTracker');
        adjustConfig.setDefaultTracker(defaultTracker);
    }

    if ('needsCost' in params) {
        var defaultTracker = getFirstParameterValue(params, 'needsCost');
        adjustConfig.enableCostDataInAttribution();
    }

    if ('sendInBackground' in params) {
        var sendInBackgroundS = getFirstParameterValue(params, 'sendInBackground');
        if (sendInBackgroundS == 'true') {
            adjustConfig.enableSendingInBackground();
        }
    }

    if ('allowIdfaReading' in params) {
        var allowIdfaReadingS = getFirstParameterValue(params, 'allowIdfaReading');
        if (allowIdfaReadingS != 'true') {
            adjustConfig.disableIdfaReading();
        }
    }

    if ('deviceIdsReadingEnabled' in params) {
        var deviceIdsReadingEnabledS = getFirstParameterValue(params, 'deviceIdsReadingEnabled');
        if (deviceIdsReadingEnabledS != 'true') {
            adjustConfig.disableDeviceIdsReading();
        }
    }

    if ('fbIdReadingEnabled' in params) {
        var fbIdReadingEnabledS = getFirstParameterValue(params, 'fbIdReadingEnabled');
        if (fbIdReadingEnabledS != 'true') {
            adjustConfig.disableFbIdReading();
        }
    }

    if ('allowAdServicesInfoReading' in params) {
        var allowAdServicesInfoReadingS = getFirstParameterValue(params, 'allowAdServicesInfoReading');
        if (allowAdServicesInfoReadingS != 'true') {
            adjustConfig.disableAdServices();
        }
    }

    if ('allowAttUsage' in params) {
        var allowAttUsageS = getFirstParameterValue(params, 'allowAttUsage');
        if (allowAttUsageS != 'true') {
            adjustConfig.disableAppTrackingTransparencyUsage();
        }
    }

    if ('allowSkAdNetworkHandling' in params) {
        var allowSkAdNetworkHandlingS = getFirstParameterValue(params, 'allowSkAdNetworkHandling');
        if (allowSkAdNetworkHandlingS != 'true') {
            adjustConfig.disableSkanAttribution();
        }
    }

    if ('externalDeviceId' in params) {
        var externalDeviceId = getFirstParameterValue(params, 'externalDeviceId');
        adjustConfig.setExternalDeviceId(externalDeviceId);
    }

    if ('firstSessionDelayEnabled' in params) {
        var firstSessionDelayEnabledS = getFirstParameterValue(params, 'firstSessionDelayEnabled');
        if (firstSessionDelayEnabledS == 'true') {
            adjustConfig.enableFirstSessionDelay();
        }
    }

    if ('storeName' in params) {
        var storeInfo;
        var storeName = getFirstParameterValue(params, 'storeName');
        storeInfo = new AdjustStoreInfo(storeName);

        if ('storeAppId' in params) {
            var storeAppId = getFirstParameterValue(params, 'storeAppId');
            storeInfo.setStoreAppId(storeAppId);
        }
        adjustConfig.setStoreInfo(storeInfo);
    }

    if ('attributionCallbackSendAll' in params) {
        var _this = this;
        adjustConfig.setAttributionCallback(function(attribution) {
            var infoToSend = {};
            if (attribution.trackerToken != null) { infoToSend.tracker_token = attribution.trackerToken; }
            if (attribution.trackerName != null) { infoToSend.tracker_name = attribution.trackerName; }
            if (attribution.network != null) { infoToSend.network = attribution.network; }
            if (attribution.campaign != null) { infoToSend.campaign = attribution.campaign; }
            if (attribution.adgroup != null) { infoToSend.adgroup = attribution.adgroup; }
            if (attribution.creative != null) { infoToSend.creative = attribution.creative; }
            if (attribution.clickLabel != null) { infoToSend.click_label = attribution.clickLabel; }
            if (attribution.costType != null) { infoToSend.cost_type = attribution.costType; }
            if (attribution.costAmount != null) { infoToSend.cost_amount = attribution.costAmount.toString(); }
            if (attribution.costCurrency != null) { infoToSend.cost_currency = attribution.costCurrency; }
            if (attribution.fbInstallReferrer != null) { infoToSend.fb_install_referrer = attribution.fbInstallReferrer; }
           
            const attributionJsonResponse = JSON.parse(attribution.jsonResponse);
            if (attributionJsonResponse.cost_amount !== undefined) {
                attributionJsonResponse.cost_amount = parseFloat(attributionJsonResponse.cost_amount.toFixed(2));
            }
            if (Platform.OS === 'ios') {
                delete attributionJsonResponse.fb_install_referrer;
            }

            if (attribution.jsonResponse != null) {
                infoToSend.json_response = JSON.stringify(attributionJsonResponse);
            }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    }

    if ('thirdPartySharingSettingsChangedCallbackSendAll' in params) {
        var _this = this;
        adjustConfig.setThirdPartySharingSettingsChangedCallback(function(thirdPartySharingSettings) {
            var infoToSend = {};
            if (thirdPartySharingSettings.thirdPartySharingSettingsJson != null) {
                infoToSend.third_party_sharing_settings = thirdPartySharingSettings.thirdPartySharingSettingsJson;
            }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    }

    if ('sessionCallbackSendSuccess' in params) {
        var _this = this;
        adjustConfig.setSessionTrackingSucceededCallback(function(sessionSuccess) {
            var infoToSend = {};
            if (sessionSuccess.message != null) { infoToSend.message = sessionSuccess.message; }
            if (sessionSuccess.timestamp != null) { infoToSend.timestamp = sessionSuccess.timestamp; }
            if (sessionSuccess.adid != null) { infoToSend.adid = sessionSuccess.adid; }
            if (sessionSuccess.jsonResponse != null) {
                infoToSend.jsonResponse = sessionSuccess.jsonResponse;
            }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    }

    if ('sessionCallbackSendFailure' in params) {
        var _this = this;
        adjustConfig.setSessionTrackingFailedCallback(function(sessionFailed) {
            var infoToSend = {};
            if (sessionFailed.message != null) { infoToSend.message = sessionFailed.message; }
            if (sessionFailed.timestamp != null) { infoToSend.timestamp = sessionFailed.timestamp; }
            if (sessionFailed.adid != null) { infoToSend.adid = sessionFailed.adid; }
            if (sessionFailed.willRetry != null) { infoToSend.willRetry = sessionFailed.willRetry.toString(); }
            if (sessionFailed.jsonResponse != null) {
                infoToSend.jsonResponse = sessionFailed.jsonResponse;
            }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    }

    if ('eventCallbackSendSuccess' in params) {
        var _this = this;
        adjustConfig.setEventTrackingSucceededCallback(function(eventSuccess) {
            var infoToSend = {};
            if (eventSuccess.message != null) { infoToSend.message = eventSuccess.message; }
            if (eventSuccess.timestamp != null) { infoToSend.timestamp = eventSuccess.timestamp; }
            if (eventSuccess.adid != null) { infoToSend.adid = eventSuccess.adid; }
            if (eventSuccess.eventToken != null) { infoToSend.eventToken = eventSuccess.eventToken; }
            if (eventSuccess.callbackId != null) { infoToSend.callbackId = eventSuccess.callbackId; }
            if (eventSuccess.jsonResponse != null) {
                infoToSend.jsonResponse = eventSuccess.jsonResponse;
            }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    }

    if ('eventCallbackSendFailure' in params) {
        var _this = this;
        adjustConfig.setEventTrackingFailedCallback(function(eventFailed) {
            var infoToSend = {};
            if (eventFailed.message != null) { infoToSend.message = eventFailed.message; }
            if (eventFailed.timestamp != null) { infoToSend.timestamp = eventFailed.timestamp; }
            if (eventFailed.adid != null) { infoToSend.adid = eventFailed.adid; }
            if (eventFailed.eventToken != null) { infoToSend.eventToken = eventFailed.eventToken; }
            if (eventFailed.callbackId != null) { infoToSend.callbackId = eventFailed.callbackId; }
            if (eventFailed.willRetry != null) { infoToSend.willRetry = eventFailed.willRetry.toString(); }
            if (eventFailed.jsonResponse != null) {
                infoToSend.jsonResponse = eventFailed.jsonResponse;
            }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    }

    if ('deferredDeeplinkCallback' in params) {
        var _this = this;
        var launchDeferredDeeplinkS = getFirstParameterValue(params, 'deferredDeeplinkCallback');
        var launchDeferredDeeplink = launchDeferredDeeplinkS === 'true';
        console.log(`[*] Launch deferred deeplink set to: ${launchDeferredDeeplink}`);
        if (launchDeferredDeeplink == false) {
            adjustConfig.disableDeferredDeeplinkOpening();
        }
        adjustConfig.setDeferredDeeplinkCallback(function(deeplink) {
            var infoToSend = {};
            if (deeplink.deeplink != null) { infoToSend.deeplink = deeplink.deeplink; }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    }

    if ('remoteTriggerCallback' in params) {
        var _this = this;
        adjustConfig.setRemoteTriggerCallback(function(remoteTrigger) {
            var infoToSend = {};
            if (remoteTrigger.label != null) { infoToSend.label = remoteTrigger.label; }
            if (remoteTrigger.payloadJson != null) { infoToSend.payload = remoteTrigger.payloadJson; }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    }
    
    if ('skanCallback' in params) {
        var _this = this;
        adjustConfig.setSkanUpdatedCallback(function(skanData) {
            var infoToSend = {};
            if (skanData.conversionValue != null) { infoToSend.conversion_value = skanData.conversionValue.toString(); }
            if (skanData.coarseValue != null) { infoToSend.coarse_value = skanData.coarseValue; }
            if (skanData.lockWindow != null) { infoToSend.lock_window = skanData.lockWindow.toString(); }
            if (skanData.lastSkanUpdate != null) { infoToSend.last_skan_update = skanData.lastSkanUpdate; }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    }

    if ('attConsentWaitingSeconds' in params) {
        var attConsentWaitingSecondsS = getFirstParameterValue(params, 'attConsentWaitingSeconds');
        var attConsentWaitingSeconds = parseFloat(attConsentWaitingSecondsS);
        adjustConfig.setAttConsentWaitingInterval(attConsentWaitingSeconds);
    }

    if ('eventDeduplicationIdsMaxSize' in params) {
        var eventDeduplicationIdsMaxSizeS = getFirstParameterValue(params, 'eventDeduplicationIdsMaxSize');
        var eventDeduplicationIdsMaxSize = parseInt(eventDeduplicationIdsMaxSizeS);
        adjustConfig.setEventDeduplicationIdsMaxSize(eventDeduplicationIdsMaxSize);
    }

    if ('coppaCompliant' in params) {
        var coppaCompliantEnabledS = getFirstParameterValue(params, 'coppaCompliant');
        if (coppaCompliantEnabledS == 'true') {
            adjustConfig.enableCoppaCompliance();
        }
    }

    if ('playStoreKids' in params) {
        var playStoreKidsEnabledS = getFirstParameterValue(params, 'playStoreKids');
        var playStoreKidsEnabled = playStoreKidsEnabledS == 'true';
        adjustConfig.enablePlayStoreKidsCompliance();
    }

    if (Platform.OS === 'android') {
        if ('allowAppSetIdReading' in params) {
            var allowAppSetIdReadingS = getFirstParameterValue(params, 'allowAppSetIdReading');
            if (allowAppSetIdReadingS != 'true') {
                adjustConfig.disableAppSetIdReading();
            }
        }
        if ('appSetIdReadingEnabled' in params) {
            var appSetIdReadingEnabledS = getFirstParameterValue(params, 'appSetIdReadingEnabled');
            var appSetIdReadingEnabled = appSetIdReadingEnabledS?.toLowerCase() == 'true';
            if (!appSetIdReadingEnabled) {
                adjustConfig.disableAppSetIdReading();
            }
        }
        if ('googleAdIdReadingEnabled' in params) {
            var googleAdIdReadingEnabledS = getFirstParameterValue(params, 'googleAdIdReadingEnabled');
            var googleAdIdReadingEnabled = googleAdIdReadingEnabledS?.toLowerCase() == 'true';
            if (!googleAdIdReadingEnabled) {
                adjustConfig.disableGoogleAdIdReading();
            }
        }
        if ('androidIdReadingEnabled' in params) {
            var androidIdReadingEnabledS = getFirstParameterValue(params, 'androidIdReadingEnabled');
            var androidIdReadingEnabled = androidIdReadingEnabledS?.toLowerCase() == 'true';
            if (!androidIdReadingEnabled) {
                adjustConfig.disableAndroidIdReading();
            }
        }
        if ('fireAdIdReadingEnabled' in params) {
            var fireAdIdReadingEnabledS = getFirstParameterValue(params, 'fireAdIdReadingEnabled');
            var fireAdIdReadingEnabled = fireAdIdReadingEnabledS?.toLowerCase() == 'true';
            if (!fireAdIdReadingEnabled) {
                adjustConfig.disableFireAdIdReading();
            }
        }
        if ('deviceIdsFromPluginsReadingEnabled' in params) {
            var deviceIdsFromPluginsReadingEnabledS = getFirstParameterValue(params, 'deviceIdsFromPluginsReadingEnabled');
            var deviceIdsFromPluginsReadingEnabled = deviceIdsFromPluginsReadingEnabledS?.toLowerCase() == 'true';
            if (!deviceIdsFromPluginsReadingEnabled) {
                adjustConfig.disableDeviceIdsFromPluginsReading();
            }
        }
    }
};

AdjustCommandExecutor.prototype.start = function(params) {
    this.config(params);
    var configNumber = 0;
    if ('configName' in params) {
        var configName = getFirstParameterValue(params, 'configName');
        configNumber = parseInt(configName.substr(configName.length - 1))
    }

    var adjustConfig = this.savedConfigs[configNumber];
    Adjust.initSdk(adjustConfig);

    delete this.savedConfigs[0];
};

AdjustCommandExecutor.prototype.event = function(params) {
    var eventNumber = 0;
    if ('eventName' in params) {
        var eventName = getFirstParameterValue(params, 'eventName');
        eventNumber = parseInt(eventName.substr(eventName.length - 1))
    }

    var adjustEvent;
    if (eventNumber in this.savedEvents) {
        adjustEvent = this.savedEvents[eventNumber];
    } else {
        var eventToken = getFirstParameterValue(params, 'eventToken');
        // weird behaviour with null value
        // double check this later to handle it on event instance level
        if (typeof eventToken !== 'string') {
            return;
        }
        adjustEvent = new AdjustEvent(eventToken);
        this.savedEvents[eventNumber] = adjustEvent;
    }

    if ('revenue' in params) {
        var revenueParams = getValueFromKey(params, 'revenue');
        var currency = revenueParams[0];
        var revenue = parseFloat(revenueParams[1]);
        adjustEvent.setRevenue(
            revenue == "null" ? null : revenue,
            currency == "null" ? null : currency);
    }

    if ('callbackParams' in params) {
        var callbackParams = getValueFromKey(params, 'callbackParams');
        for (var i = 0; i < callbackParams.length; i += 2) {
            var key = callbackParams[i];
            var value = callbackParams[i + 1];
            adjustEvent.addCallbackParameter(
                key == "null" ? null : key,
                value == "null" ? null : value);
        }
    }

    if ('partnerParams' in params) {
        var partnerParams = getValueFromKey(params, 'partnerParams');
        for (var i = 0; i < partnerParams.length; i += 2) {
            var key = partnerParams[i];
            var value = partnerParams[i + 1];
            adjustEvent.addPartnerParameter(
                key == "null" ? null : key,
                value == "null" ? null : value);
        }
    }

    if ('orderId' in params) {
        var orderId = getFirstParameterValue(params, 'orderId');
        adjustEvent.setTransactionId(orderId);
    }

    if ('callbackId' in params) {
        var callbackId = getFirstParameterValue(params, 'callbackId');
        adjustEvent.setCallbackId(callbackId);
    }

    if ('productId' in params) {
        var productId = getFirstParameterValue(params, 'productId');
        adjustEvent.setProductId(productId);
    }

    if (Platform.OS === 'android') {
        if ('purchaseToken' in params) {
            var purchaseToken = getFirstParameterValue(params, 'purchaseToken');
            adjustEvent.setPurchaseToken(purchaseToken);
        }
    }

    if ('transactionId' in params) {
        var transactionId = getFirstParameterValue(params, 'transactionId');
        adjustEvent.setTransactionId(transactionId);
    }

    if ('deduplicationId' in params) {
        var deduplicationId = getFirstParameterValue(params, 'deduplicationId');
        adjustEvent.setDeduplicationId(deduplicationId);
    }
};

AdjustCommandExecutor.prototype.trackEvent = function(params) {
    this.event(params);
    var eventNumber = 0;
    if ('eventName' in params) {
        var eventName = getFirstParameterValue(params, 'eventName');
        eventNumber = parseInt(eventName.substr(eventName.length - 1))
    }

    var adjustEvent = this.savedEvents[eventNumber];
    Adjust.trackEvent(adjustEvent);

    delete this.savedEvents[0];
};

AdjustCommandExecutor.prototype.setReferrer = function(params) {
    var referrer = getFirstParameterValue(params, 'referrer');
    Adjust.setReferrer(referrer);
};

AdjustCommandExecutor.prototype.pause = function(params) {
    Adjust.onPause('test');
};

AdjustCommandExecutor.prototype.resume = function(params) {
    Adjust.onResume('test');
};

AdjustCommandExecutor.prototype.setEnabled = function(params) {
    if (getFirstParameterValue(params, 'enabled') == 'true') {
        Adjust.enable();
    } else {
        Adjust.disable();
    }
};

AdjustCommandExecutor.prototype.setOfflineMode = function(params) {
    if (getFirstParameterValue(params, 'enabled') == 'true') {
        Adjust.switchToOfflineMode();
    } else {
        Adjust.switchBackToOnlineMode();
    }
};

AdjustCommandExecutor.prototype.addGlobalCallbackParameter = function(params) {
    var list = getValueFromKey(params, 'KeyValue');
    for (var i = 0; i < list.length; i += 2) {
        var key = list[i];
        var value = list[i + 1];
        Adjust.addGlobalCallbackParameter(
            key == "null" ? null : key,
            value == "null" ? null : value);
    }
};

AdjustCommandExecutor.prototype.addGlobalPartnerParameter = function(params) {
    var list = getValueFromKey(params, 'KeyValue');
    for (var i = 0; i < list.length; i += 2) {
        var key = list[i];
        var value = list[i + 1];
        Adjust.addGlobalPartnerParameter(
            key == "null" ? null : key,
            value == "null" ? null : value);
    }
};

AdjustCommandExecutor.prototype.removeGlobalCallbackParameter = function(params) {
    if ('key' in params) {
        var list = getValueFromKey(params, 'key');
        for (var i = 0; i < list.length; i += 1) {
            Adjust.removeGlobalCallbackParameter(list[i] == "null" ? null : list[i]);
        }
    }
};

AdjustCommandExecutor.prototype.removeGlobalPartnerParameter = function(params) {
    if ('key' in params) {
        var list = getValueFromKey(params, 'key');
        for (var i = 0; i < list.length; i += 1) {
            Adjust.removeGlobalPartnerParameter(list[i] == "null" ? null : list[i]);
        }
    }
};

AdjustCommandExecutor.prototype.removeGlobalCallbackParameters = function(params) {
    Adjust.removeGlobalCallbackParameters();
};

AdjustCommandExecutor.prototype.removeGlobalPartnerParameters = function(params) {
    Adjust.removeGlobalPartnerParameters();
};

AdjustCommandExecutor.prototype.setPushToken = function(params) {
    var token = getFirstParameterValue(params, 'pushToken');
    Adjust.setPushToken(token);
};

AdjustCommandExecutor.prototype.openDeeplink = function(params) {
    var deeplink = getFirstParameterValue(params, 'deeplink');
    var adjustDeeplink = new AdjustDeeplink(deeplink);
    var referrer = getFirstParameterValue(params, 'referrer');
    if (typeof referrer === 'string') {
        adjustDeeplink.setReferrer(referrer);
    }
    Adjust.processDeeplink(adjustDeeplink);
};

AdjustCommandExecutor.prototype.gdprForgetMe = function(params) {
    Adjust.gdprForgetMe();
};

AdjustCommandExecutor.prototype.sendReferrer = function(params) {
    var referrer = getFirstParameterValue(params, 'referrer');
    Adjust.setReferrer(referrer);
};

AdjustCommandExecutor.prototype.trackThirdPartySharing = function(params) {
    var isEnabled = null;
    if ('isEnabled' in params) {
        isEnabled = getFirstParameterValue(params, 'isEnabled') == 'true';
    }
    var adjustThirdPartySharing = new AdjustThirdPartySharing(isEnabled);

    if ('granularOptions' in params) {
        var granularOptions = getValueFromKey(params, 'granularOptions');
        for (var i = 0; i < granularOptions.length; i += 3) {
            var partnerName = granularOptions[i];
            var key = granularOptions[i + 1];
            var value = granularOptions[i + 2];
            adjustThirdPartySharing.addGranularOption(
                partnerName == "null" ? null : partnerName,
                key == "null" ? null : key,
                value == "null" ? null : value);
        }
    }

    if ('partnerSharingSettings' in params) {
        var partnerSharingSettings = getValueFromKey(params, 'partnerSharingSettings');
        for (var i = 0; i < partnerSharingSettings.length; i += 3) {
            var partnerName = partnerSharingSettings[i];
            var key = partnerSharingSettings[i + 1];
            var value = partnerSharingSettings[i + 2] === 'true';
            adjustThirdPartySharing.addPartnerSharingSetting(
                partnerName == "null" ? null : partnerName,
                key == "null" ? null : key,
                value);
        }
    }

    Adjust.trackThirdPartySharing(adjustThirdPartySharing);
};

AdjustCommandExecutor.prototype.trackMeasurementConsent = function(params) {
    var isEnabled = getFirstParameterValue(params, 'isEnabled') == 'true';
    Adjust.trackMeasurementConsent(isEnabled);
};

AdjustCommandExecutor.prototype.trackAppStoreSubscription = function(params) {
    if (Platform.OS === 'ios') {
        var price = getFirstParameterValue(params, 'revenue');
        var currency = getFirstParameterValue(params, 'currency');
        var transactionId = getFirstParameterValue(params, 'transactionId');
        var transactionDate = getFirstParameterValue(params, 'transactionDate');
        var salesRegion = getFirstParameterValue(params, 'salesRegion');

        var subscription = new AdjustAppStoreSubscription(price, currency, transactionId);
        subscription.setTransactionDate(transactionDate);
        subscription.setSalesRegion(salesRegion);

        if ('callbackParams' in params) {
            var callbackParams = getValueFromKey(params, 'callbackParams');
            for (var i = 0; i < callbackParams.length; i += 2) {
                var key = callbackParams[i];
                var value = callbackParams[i + 1];
                subscription.addCallbackParameter(
                    key == "null" ? null : key,
                    value == "null" ? null : value);
            }
        }

        if ('partnerParams' in params) {
            var partnerParams = getValueFromKey(params, 'partnerParams');
            for (var i = 0; i < partnerParams.length; i += 2) {
                var key = partnerParams[i];
                var value = partnerParams[i + 1];
                subscription.addPartnerParameter(
                    key == "null" ? null : key,
                    value == "null" ? null : value);
            }
        }

        Adjust.trackAppStoreSubscription(subscription);

    } else if (Platform.OS === 'android') {
        var price = getFirstParameterValue(params, 'revenue');
        var currency = getFirstParameterValue(params, 'currency');
        var sku = getFirstParameterValue(params, 'productId');
        var signature = getFirstParameterValue(params, 'receipt');
        var purchaseToken = getFirstParameterValue(params, 'purchaseToken');
        var orderId = getFirstParameterValue(params, 'transactionId');
        var purchaseTime = getFirstParameterValue(params, 'transactionDate');

        var subscription = new AdjustPlayStoreSubscription(Number(price), currency, sku, orderId, signature, purchaseToken);
        subscription.setPurchaseTime(Number(purchaseTime));

        if ('callbackParams' in params) {
            var callbackParams = getValueFromKey(params, 'callbackParams');
            for (var i = 0; i < callbackParams.length; i += 2) {
                var key = callbackParams[i];
                var value = callbackParams[i + 1];
                subscription.addCallbackParameter(
                    key == "null" ? null : key,
                    value == "null" ? null : value);
            }
        }

        if ('partnerParams' in params) {
            var partnerParams = getValueFromKey(params, 'partnerParams');
            for (var i = 0; i < partnerParams.length; i += 2) {
                var key = partnerParams[i];
                var value = partnerParams[i + 1];
                subscription.addPartnerParameter(
                    key == "null" ? null : key,
                    value == "null" ? null : value);
            }
        }

        Adjust.trackPlayStoreSubscription(subscription);
    }
};

AdjustCommandExecutor.prototype.trackAdRevenue = function(params) {
    var adjustAdRevenue;
    var source = getFirstParameterValue(params, 'adRevenueSource');
    // weird behaviour with null value
    // double check this later to handle it on event instance level
    if (typeof source !== 'string') {
        return;
    }
    adjustAdRevenue = new AdjustAdRevenue(source);

    if ('revenue' in params) {
        var revenueParams = getValueFromKey(params, 'revenue');
        var currency = revenueParams[0];
        var revenue = parseFloat(revenueParams[1]);
        adjustAdRevenue.setRevenue(
            revenue == "null" ? null : revenue,
            currency == "null" ? null : currency);
    }

    if ('adImpressionsCount' in params) {
        var adImpressionsCount = getFirstParameterValue(params, 'adImpressionsCount');
        var adImpressionsCountValue = parseInt(adImpressionsCount);
        adjustAdRevenue.setAdImpressionsCount(adImpressionsCountValue);
    }

    if ('adRevenueUnit' in params) {
        var adRevenueUnit = getFirstParameterValue(params, 'adRevenueUnit');

        // test server might set adRevenueUnit to be undefined/null, which gets
        // serialized/deserialized as string 'null', leading to failed test
        if (adRevenueUnit === 'null') {
            adRevenueUnit = null;
        }

        adjustAdRevenue.setAdRevenueUnit(adRevenueUnit);
    }

    if ('adRevenuePlacement' in params) {
        var adRevenuePlacement = getFirstParameterValue(params, 'adRevenuePlacement');

        // test server might set adRevenuePlacement to be undefined/null, which gets
        // serialized/deserialized as string 'null', leading to failed test
        if (adRevenuePlacement === 'null') {
            adRevenuePlacement = null;
        }

        adjustAdRevenue.setAdRevenuePlacement(adRevenuePlacement);
    }

    if ('adRevenueNetwork' in params) {
        var adRevenueNetwork = getFirstParameterValue(params, 'adRevenueNetwork');

        // test server might set adRevenueNetwork to be undefined/null, which gets
        // serialized/deserialized as string 'null', leading to failed test
        if (adRevenueNetwork === 'null') {
            adRevenueNetwork = null;
        }

        adjustAdRevenue.setAdRevenueNetwork(adRevenueNetwork);
    }

    if ('callbackParams' in params) {
        var callbackParams = getValueFromKey(params, 'callbackParams');
        for (var i = 0; i < callbackParams.length; i += 2) {
            var key = callbackParams[i];
            var value = callbackParams[i + 1];
            adjustAdRevenue.addCallbackParameter(
                key == "null" ? null : key,
                value == "null" ? null : value);
        }
    }

    if ('partnerParams' in params) {
        var partnerParams = getValueFromKey(params, 'partnerParams');
        for (var i = 0; i < partnerParams.length; i += 2) {
            var key = partnerParams[i];
            var value = partnerParams[i + 1];
            adjustAdRevenue.addPartnerParameter(
                key == "null" ? null : key,
                value == "null" ? null : value);
        }
    }
    Adjust.trackAdRevenue(adjustAdRevenue);
};

AdjustCommandExecutor.prototype.getLastDeeplink = function(params) {
    var testCallbackId = getFirstParameterValue(params, 'testCallbackId');
    var _this = this;
    Adjust.getLastDeeplink(function(lastDeeplink) {
        var infoToSend = {};
        if (lastDeeplink != null) { infoToSend.last_deeplink = lastDeeplink; }
        if (testCallbackId) {
            infoToSend.test_callback_id = testCallbackId;
        }
        AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
    });
};

AdjustCommandExecutor.prototype.verifyPurchase = function(params) {
    if (Platform.OS === 'ios') {
        var productId = getFirstParameterValue(params, 'productId');
        var transactionId = getFirstParameterValue(params, 'transactionId');
        var purchase = new AdjustAppStorePurchase(productId, transactionId);

        var _this = this;
        Adjust.verifyAppStorePurchase(purchase, function(verificationInfo) {
            var infoToSend = {};
            if (verificationInfo.verificationStatus != null) { infoToSend.verification_status = verificationInfo.verificationStatus; }
            if (verificationInfo.code != null) { infoToSend.code = verificationInfo.code.toString(); }
            if (verificationInfo.message != null) { infoToSend.message = verificationInfo.message; }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    } else if (Platform.OS === 'android') {
        var productId = getFirstParameterValue(params, 'productId');
        var purchaseToken = getFirstParameterValue(params, 'purchaseToken');
        var purchase = new AdjustPlayStorePurchase(productId, purchaseToken);

        var _this = this;
        Adjust.verifyPlayStorePurchase(purchase, function(verificationInfo) {
            var infoToSend = {};
            if (verificationInfo.verificationStatus != null) { infoToSend.verification_status = verificationInfo.verificationStatus; }
            if (verificationInfo.code != null) { infoToSend.code = verificationInfo.code.toString(); }
            if (verificationInfo.message != null) { infoToSend.message = verificationInfo.message; }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    }
};

AdjustCommandExecutor.prototype.verifyTrack = function(params) {
    var _this = this;
    this.event(params);
    var eventNumber = 0;
    if (Platform.OS === 'ios') {
        if ('eventName' in params) {
            var eventName = getFirstParameterValue(params, 'eventName');
            eventNumber = parseInt(eventName.substr(eventName.length - 1))
        }
        var adjustEvent = this.savedEvents[eventNumber];
        Adjust.verifyAndTrackAppStorePurchase(adjustEvent, function(verificationResult) {
            var infoToSend = {};
            if (verificationResult.verificationStatus != null) { infoToSend.verification_status = verificationResult.verificationStatus; }
            if (verificationResult.code != null) { infoToSend.code = verificationResult.code.toString(); }
            if (verificationResult.message != null) { infoToSend.message = verificationResult.message; }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });

    } else if (Platform.OS === 'android') {
        if ('eventName' in params) {
            var eventName = getFirstParameterValue(params, 'eventName');
            eventNumber = parseInt(eventName.substr(eventName.length - 1))
        }
        var adjustEvent = this.savedEvents[eventNumber];
        Adjust.verifyAndTrackPlayStorePurchase(adjustEvent, function(verificationResult) {
            var infoToSend = {};
            if (verificationResult.verificationStatus != null) { infoToSend.verification_status = verificationResult.verificationStatus; }
            if (verificationResult.code != null) { infoToSend.code = verificationResult.code.toString(); }
            if (verificationResult.message != null) { infoToSend.message = verificationResult.message; }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    }
   
    delete this.savedEvents[0];
};

AdjustCommandExecutor.prototype.processDeeplink = function(params) {
    var deeplink = getFirstParameterValue(params, 'deeplink');
    var adjustDeeplink = new AdjustDeeplink(deeplink);
    var referrer = getFirstParameterValue(params, 'referrer');
    if (typeof referrer === 'string') {
        adjustDeeplink.setReferrer(referrer);
    }
    var _this = this;
    Adjust.processAndResolveDeeplink(adjustDeeplink, function(resolvedLink) {
        var infoToSend = {};
        if (resolvedLink != null) { infoToSend.resolved_link = resolvedLink; }
        AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
    });
};

AdjustCommandExecutor.prototype.coppaComplianceInDelay = function(params) {
    if (getFirstParameterValue(params, 'isEnabled') == 'true') {
        Adjust.enableCoppaComplianceInDelay();
    } else {
        Adjust.disableCoppaComplianceInDelay();
    }
};

AdjustCommandExecutor.prototype.enableCoppaComplianceInDelay = function() {
    Adjust.enableCoppaComplianceInDelay();
};

AdjustCommandExecutor.prototype.disableCoppaComplianceInDelay = function() {
    Adjust.disableCoppaComplianceInDelay();
};

AdjustCommandExecutor.prototype.playStoreKidsComplianceInDelay = function(params) {
    if (getFirstParameterValue(params, 'isEnabled') == 'true') {
        Adjust.enablePlayStoreKidsComplianceInDelay();
    } else {
        Adjust.disablePlayStoreKidsComplianceInDelay();
    }
};

AdjustCommandExecutor.prototype.enablePlayStoreKidsComplianceInDelay = function() {
    Adjust.enablePlayStoreKidsComplianceInDelay();
};

AdjustCommandExecutor.prototype.disablePlayStoreKidsComplianceInDelay = function() {
    Adjust.disablePlayStoreKidsComplianceInDelay();
};

AdjustCommandExecutor.prototype.endFirstSessionDelay = function() {
    Adjust.endFirstSessionDelay();
};

AdjustCommandExecutor.prototype.setExternalDeviceIdInDelay = function(params) {
    var externalDeviceId = getFirstParameterValue(params, 'externalDeviceId');
    Adjust.setExternalDeviceIdInDelay(externalDeviceId);
};

AdjustCommandExecutor.prototype.setExternalUserId = function(params) {
    var externalUserId = getFirstParameterValue(params, 'externalUserId');
    Adjust.setExternalUserId(externalUserId);
};

AdjustCommandExecutor.prototype.removeExternalUserId = function(params) {
    Adjust.removeExternalUserId();
};

AdjustCommandExecutor.prototype.externalUserIdGetter = function(params) {
    var testCallbackId = getFirstParameterValue(params, 'testCallbackId');
    var _this = this;
    Adjust.getExternalUserId(function(externalUserId) {
        var infoToSend = {};
        if (externalUserId != null) {
            infoToSend.external_user_id = externalUserId;
        } else {
            if (Platform.OS === 'ios') {
                infoToSend.external_user_id = 'nil';
            } else if (Platform.OS === 'android') {
                infoToSend.external_user_id = 'null';
            }
        }
        if (testCallbackId) {
            infoToSend.test_callback_id = testCallbackId;
        }
        AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
    });
};

AdjustCommandExecutor.prototype.adidGetter = function(params) {
    var testCallbackId = getFirstParameterValue(params, 'testCallbackId');
    var _this = this;
    Adjust.getAdid(function(adid) {
        var infoToSend = {};
        if (adid != null) { infoToSend.adid = adid; }
        if (testCallbackId) {
            infoToSend.test_callback_id = testCallbackId;
        }
        AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
    });
};

AdjustCommandExecutor.prototype.adidGetterWithTimeout = function(params) {
    var timeoutStr = getFirstParameterValue(params, 'timeout');
    var timeout = parseInt(timeoutStr);
    var testCallbackId = getFirstParameterValue(params, 'testCallbackId');
    var _this = this;
    Adjust.getAdidWithTimeout(timeout, function(adid) {
        var infoToSend = {};
        if (adid != null) {
            infoToSend.adid = adid;
        } else {
            if (Platform.OS === 'ios') {
                infoToSend.adid = 'nil';
            } else if (Platform.OS === 'android') {
                infoToSend.adid = 'null';
            }
        }
        if (testCallbackId) {
            infoToSend.test_callback_id = testCallbackId;
        }
        AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
    });
};

AdjustCommandExecutor.prototype.tpsSettingsGetter = function(params) {
    var timeoutStr = getFirstParameterValue(params, 'timeout');
    var timeout = parseInt(timeoutStr);
    var testCallbackId = getFirstParameterValue(params, 'testCallbackId');
    var _this = this;
    Adjust.getThirdPartySharingSettingsWithTimeout(timeout, function(thirdPartySharingSettingsJson) {
        var infoToSend = {};
        if (thirdPartySharingSettingsJson != null) {
            infoToSend.third_party_sharing = thirdPartySharingSettingsJson;
        } else {
            if (Platform.OS === 'ios') {
                infoToSend.third_party_sharing = 'nil';
            } else if (Platform.OS === 'android') {
                infoToSend.third_party_sharing = 'null';
            }
        }
        if (testCallbackId) {
            infoToSend.test_callback_id = testCallbackId;
        }
        AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
    });
};

AdjustCommandExecutor.prototype.attributionGetter = function(params) {
    var testCallbackId = getFirstParameterValue(params, 'testCallbackId');
    var _this = this;
    Adjust.getAttribution(function(attribution) {
        var infoToSend = {};
        if (attribution.trackerToken != null) { infoToSend.tracker_token = attribution.trackerToken; }
        if (attribution.trackerName != null) { infoToSend.tracker_name = attribution.trackerName; }
        if (attribution.network != null) { infoToSend.network = attribution.network; }
        if (attribution.campaign != null) { infoToSend.campaign = attribution.campaign; }
        if (attribution.adgroup != null) { infoToSend.adgroup = attribution.adgroup; }
        if (attribution.creative != null) { infoToSend.creative = attribution.creative; }
        if (attribution.clickLabel != null) { infoToSend.click_label = attribution.clickLabel; }
        if (attribution.costType != null) { infoToSend.cost_type = attribution.costType; }
        if (attribution.costAmount != null) { infoToSend.cost_amount = attribution.costAmount.toString(); }
        if (attribution.costCurrency != null) { infoToSend.cost_currency = attribution.costCurrency; }
        if (attribution.fbInstallReferrer != null) { infoToSend.fb_install_referrer = attribution.fbInstallReferrer; }

        const attributionJsonResponse = JSON.parse(attribution.jsonResponse);
        if (attributionJsonResponse.cost_amount !== undefined) {
            attributionJsonResponse.cost_amount = parseFloat(attributionJsonResponse.cost_amount.toFixed(2));
        }
        if (Platform.OS === 'ios') {
            delete attributionJsonResponse.fb_install_referrer;
        }
        infoToSend.json_response = JSON.stringify(attributionJsonResponse);
        if (testCallbackId) {
            infoToSend.test_callback_id = testCallbackId;
        }

        AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
    });
};

AdjustCommandExecutor.prototype.attributionGetterWithTimeout = function(params) {
    var timeoutStr = getFirstParameterValue(params, 'timeout');
    var timeout = parseInt(timeoutStr);
    var testCallbackId = getFirstParameterValue(params, 'testCallbackId');
    var _this = this;
    Adjust.getAttributionWithTimeout(timeout, function(attribution) {
        var infoToSend = {};
        if (attribution != null) {
            if (attribution.trackerToken != null) { infoToSend.tracker_token = attribution.trackerToken; }
            if (attribution.trackerName != null) { infoToSend.tracker_name = attribution.trackerName; }
            if (attribution.network != null) { infoToSend.network = attribution.network; }
            if (attribution.campaign != null) { infoToSend.campaign = attribution.campaign; }
            if (attribution.adgroup != null) { infoToSend.adgroup = attribution.adgroup; }
            if (attribution.creative != null) { infoToSend.creative = attribution.creative; }
            if (attribution.clickLabel != null) { infoToSend.click_label = attribution.clickLabel; }
            if (attribution.costType != null) { infoToSend.cost_type = attribution.costType; }
            if (attribution.costAmount != null) { infoToSend.cost_amount = attribution.costAmount.toString(); }
            if (attribution.costCurrency != null) { infoToSend.cost_currency = attribution.costCurrency; }
            if (attribution.fbInstallReferrer != null) { infoToSend.fb_install_referrer = attribution.fbInstallReferrer; }

            if (attribution.jsonResponse != null && attribution.jsonResponse.length > 0) {
                try {
                    var rawJson = attribution.jsonResponse;
                    if (rawJson.length > 0) {
                        var jsonMap = JSON.parse(rawJson);
                        if (Platform.OS === 'ios') {
                            delete jsonMap.fb_install_referrer;
                        }
                        var jsonString = JSON.stringify(jsonMap);
                        infoToSend.json_response = jsonString;
                    }
                } catch (e) {
                    console.log("JSON Parsing Error: " + e);
                }
            }
        } else {
            if (Platform.OS === 'ios') {
                infoToSend.attribution = 'nil';
            } else if (Platform.OS === 'android') {
                infoToSend.attribution = 'null';
            }
        }
        if (testCallbackId) {
            infoToSend.test_callback_id = testCallbackId;
        }
        AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
    });
};

AdjustCommandExecutor.prototype.idfaGetter = function(params) {
    var testCallbackId = getFirstParameterValue(params, 'testCallbackId');
    var _this = this;
    if (Platform.OS === 'ios') {
        Adjust.getIdfa(function(idfa) {
            var infoToSend = {};
            if (idfa != null) { infoToSend.idfa = idfa; }
            if (testCallbackId) {
                infoToSend.test_callback_id = testCallbackId;
            }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    } else {
        console.log('[Adjust]: Error! IDFA is not available on this platform.');
    }
};

AdjustCommandExecutor.prototype.idfvGetter = function(params) {
    var testCallbackId = getFirstParameterValue(params, 'testCallbackId');
    var _this = this;
    if (Platform.OS === 'ios') {
        Adjust.getIdfv(function(idfv) {
            var infoToSend = {};
            if (idfv != null) { infoToSend.idfv = idfv; }
            if (testCallbackId) {
                infoToSend.test_callback_id = testCallbackId;
            }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    } else {
        console.log('[Adjust]: Error! IDFV is not available on this platform.');
    }
};

AdjustCommandExecutor.prototype.googleAdIdGetter = function(params) {
    var testCallbackId = getFirstParameterValue(params, 'testCallbackId');
    var _this = this;
    if (Platform.OS === 'android') {
        Adjust.getGoogleAdId(function(googleAdId) {
            var infoToSend = {};
            if (googleAdId != null) { infoToSend.gps_adid = googleAdId; }
            if (testCallbackId) {
                infoToSend.test_callback_id = testCallbackId;
            }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    } else {
        console.log('[Adjust]: Error! Google Advertising ID is not available on this platform.');
    }
};

AdjustCommandExecutor.prototype.amazonAdIdGetter = function(params) {
    var testCallbackId = getFirstParameterValue(params, 'testCallbackId');
    var _this = this;
    if (Platform.OS === 'android') {
        Adjust.getAmazonAdId(function(amazonAdId) {
            var infoToSend = {};
            if (amazonAdId != null) { infoToSend.fire_adid = amazonAdId; }
            if (testCallbackId) {
                infoToSend.test_callback_id = testCallbackId;
            }
            AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
        });
    } else {
        console.log('[Adjust]: Error! Amazon Fire Advertising ID is not available on this platform.');
    }
};

AdjustCommandExecutor.prototype.sdkVersionGetter = function(params) {
    var testCallbackId = getFirstParameterValue(params, 'testCallbackId');
    var _this = this;
    Adjust.getSdkVersion(function(sdkVersion) {
        var infoToSend = {};
        if (sdkVersion != null) { infoToSend.sdk_version = sdkVersion; }
        if (testCallbackId) {
            infoToSend.test_callback_id = testCallbackId;
        }
        AdjustSdkTest.sendInfoToServer(_this.extraPath, infoToSend);
    });
};

// Util methods
function getValueFromKey(params, key) {
    if (key in params) {
        return params[key];
    }

    return null;
}

function getFirstParameterValue(params, key) {
    if (key in params) {
        var param = params[key];

        if (param != null && param.length >= 1) {
            return param[0];
        }
    }

    return null;
}
