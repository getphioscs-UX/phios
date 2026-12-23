/**
 * PHI OS Reading → Navigation Bridge.
 *
 * Creates the canonical Navigation Input from a completed Reality Reading,
 * stores it within the current browser session, and continues to the
 * Reality Navigation Workspace.
 */

import {
  SCHEMA_IDS
} from '../core/schema-registry.js';

import {
  getLanguage,
  getLocale,
  t
} from '../i18n.js';

import {
  SESSION,
  setSession,
  qs,
  cleanText
} from '../shared.js';

const NAVIGATION_INPUT_KEY =
  SESSION.navigationInput;

const NAVIGATION_PAGE =
  '/reality-navigation.html';

function isObject(value) {
  return value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value);
}

function list(value) {
  return Array.isArray(value)
    ? value
    : [];
}

function normalizeOutputLanguage(value) {
  const language = cleanText(value)
    .toLowerCase()
    .replaceAll('_', '-');

  return (
    language === 'zh' ||
    language.startsWith('zh-')
  )
    ? 'zh'
    : 'en';
}

function normalizeLocale(
  locale,
  outputLanguage
) {
  const normalized = cleanText(locale)
    .toLowerCase()
    .replaceAll('_', '-');

  if (
    outputLanguage === 'zh' ||
    normalized === 'zh' ||
    normalized.startsWith('zh-')
  ) {
    return 'zh-Hans';
  }

  return 'en';
}

function resolveLanguageContract(response) {
  const sourceContract =
    isObject(
      response
        ?.readingInput
        ?.languageContract
    )
      ? response
          .readingInput
          .languageContract
      : {};

  const outputLanguage =
    normalizeOutputLanguage(
      getLanguage() ||
      sourceContract.outputLanguage ||
      response
        ?.languageContract
        ?.outputLanguage
    );

  const locale =
    normalizeLocale(
      getLocale() ||
      sourceContract.locale ||
      response
        ?.languageContract
        ?.locale,
      outputLanguage
    );

  return {
    locale,
    outputLanguage
  };
}

export function createNavigationInput(
  response
) {
  const reading =
    response?.reading;

  if (
    !isObject(reading) ||
    reading.navigationHandoff?.readingSchemaVersion !== reading.schemaVersion ||
    !reading.navigationHandoff?.revision || !(reading.navigationHandoff.expiresAt > Date.now()) ||
    reading
      ?.navigationReadiness
      ?.ready !==
    true
  ) {
    throw new Error(
      cleanText(
        reading
          ?.navigationReadiness
          ?.reason
      ) ||
      'Reality Reading is not ready for Navigation.'
    );
  }

  const runtimeEntityId =
    cleanText(
      response.runtimeEntityId ||
      reading.runtimeEntityId
    );

  const runtimeEntryId =
    cleanText(
      response.runtimeEntryId ||
      reading.runtimeEntryId
    );

  if (
    !runtimeEntityId ||
    !runtimeEntryId
  ) {
    throw new Error(
      'Reality Reading is missing its Runtime identity.'
    );
  }

  // Send references, not the Reading report, reflection or cached summaries.
  const h = reading.navigationHandoff;
  const languageContract = resolveLanguageContract(response);
  const storageAllowed =
    response
      ?.readingInput
      ?.persistence
      ?.storageAllowed ===
    true;

  return {
    schemaVersion:
      SCHEMA_IDS.NAVIGATION_INPUT,

    createdAt:
      new Date().toISOString(),

    runtimeEntityId,
    runtimeEntryId,

    sourceStage:
      'reality_reading',

    scope:
      cleanText(
        response
          ?.readingInput
          ?.scope
      ) ||
      'individual',

    reading: {
      schemaVersion:reading.schemaVersion,runtimeEntityId,runtimeEntryId,
      status:reading.status,expiresAt:reading.expiresAt,
      navigationReadiness:{ready:true},
      navigationHandoff:{
        schemaVersion:h.schemaVersion,readingSchemaVersion:h.readingSchemaVersion,
        runtimeEntityId:h.runtimeEntityId,runtimeEntryId:h.runtimeEntryId,
        navigationReady:h.navigationReady,revision:h.revision,expiresAt:h.expiresAt,
        carrierRevision:h.carrierRevision,
        carrierRefs:list(h.carrierRefs).map(({id,sourceId,version})=>({id,sourceId,version})),
        reconstructionVersion:h.reconstructionVersion,evidenceVersion:h.evidenceVersion,
        desiredDirection:h.desiredDirection, evidenceBoundary:h.evidenceBoundary,
        blockers:h.blockers,advisories:h.advisories,selectedPath:h.selectedPath,
        availablePaths:list(h.availablePaths).map(({id})=>({id})),
        recommendedPriority:h.recommendedPriority,runtimeCapabilities:[],driverPriority:[]
      }
    },
    evidenceBoundary:h.evidenceBoundary,

    interpretationPolicy: {
      evidenceBeforeInterpretation:
        true,

      preserveUnknownReality:
        true
    },

    navigationPolicy: {
      recommendationListDisabled:
        true,

      evidenceWatchRequired:
        true,

      reviewConditionsRequired:
        true,

      professionalAssessmentSeparated:
        true,

      userChoiceRequired:
        true,

      automaticPathSelectionAllowed:
        false,

      deterministicCommandsAllowed:
        false,

      outcomePredictionAllowed:
        false,

      professionalJudgmentReplacementAllowed:
        false
    },

    languageContract,

    persistence: {
      storageAllowed,

      performed:
        false,

      mode:
        'session_only'
    }
  };
}

export function bindContinueToNavigation(
  getResponse
) {
  const button =
    qs('#continueToNavigation');

  if (!button) {
    return {
      bound: false
    };
  }

  const currentResponse = () => (
    typeof getResponse === 'function'
      ? getResponse()
      : getResponse
  );

  const refresh = () => {
    const response =
      currentResponse();

    const ready =
      response
        ?.reading
        ?.navigationReadiness
        ?.ready ===
      true;

    const blockers = list(
      response?.reading?.navigationReadiness?.blockers
    ).map(cleanText).filter(Boolean);
    const advisories = list(
      response?.reading?.navigationReadiness?.advisories
    ).map(cleanText).filter(Boolean);

    button.dataset.navigationReady = ready ? 'true' : 'false';
    button.dataset.navigationBlockers = blockers.join(',');
    button.dataset.navigationAdvisories = advisories.join(',');

    button.disabled =
      !ready;

    button.setAttribute(
      'aria-disabled',
      ready
        ? 'false'
        : 'true'
    );

    button.title =
      ready
        ? t(
            'reading.continueButton'
          )
        : cleanText(
            response
              ?.reading
              ?.navigationReadiness
              ?.reason
          ) ||
          t(
            'reading.noReading'
          );
  };

  button.addEventListener(
    'click',
    event => {
      event.preventDefault();

      if (button.disabled) {
        return;
      }

      try {
        const input =
          createNavigationInput(
            currentResponse()
          );

        setSession(
          NAVIGATION_INPUT_KEY,
          input
        );

        location.assign(
          NAVIGATION_PAGE
        );
      } catch (error) {
        console.error(
          'PHI OS Navigation Input creation failed:',
          error
        );

        button.title =
          cleanText(
            error?.message
          ) ||
          'Reality Navigation could not be prepared.';
      }
    }
  );

  refresh();

  return {
    bound: true,
    refresh
  };
}
