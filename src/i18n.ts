
import { useEffect, useState } from "react";
import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import translationEN from './locales/en.json';
import translationAR from './locales/ar.json';

const resources = {
  en: {
    translation: translationEN
  },
  ar: {
    translation: translationAR
  }
};

const getSavedLanguage = () => {
  if (typeof window === "undefined") return "en";
  try {
    const savedLanguage = window.localStorage.getItem("app_lang");
    return savedLanguage === "ar" || savedLanguage === "en" ? savedLanguage : "en";
  } catch (error) {
    console.error("Failed to restore the saved language:", error);
    return "en";
  }
};

const applyDocumentLanguage = (language: string) => {
  if (typeof window === "undefined" || !document.documentElement) return;
  const languageCode = language.startsWith("ar") ? "ar" : "en";
  document.documentElement.dir = languageCode === "ar" ? "rtl" : "ltr";
  document.documentElement.lang = languageCode;
  try {
    window.localStorage.setItem("app_lang", languageCode);
  } catch (error) {
    console.error("Failed to save the selected language:", error);
  }
};

const arabicCharacterPattern =
  /[\u0621-\u064a\u066e-\u06d3\u06fa-\u06fc\u0750-\u077f\u08a0-\u08ff]/u;

const diacriticMap: Record<string, string> = {
  "\u064b": "an",
  "\u064c": "un",
  "\u064d": "in",
  "\u064e": "a",
  "\u064f": "u",
  "\u0650": "i",
  "\u0651": "",
  "\u0652": "",
  "\u0670": "a",
};

const letterMap: Record<string, string> = {
  "\u0621": "",
  "\u0622": "a",
  "\u0623": "a",
  "\u0624": "u",
  "\u0625": "i",
  "\u0626": "i",
  "\u0627": "a",
  "\u0628": "b",
  "\u0629": "a",
  "\u062a": "t",
  "\u062b": "th",
  "\u062c": "j",
  "\u062d": "h",
  "\u062e": "kh",
  "\u062f": "d",
  "\u0630": "dh",
  "\u0631": "r",
  "\u0632": "z",
  "\u0633": "s",
  "\u0634": "sh",
  "\u0635": "s",
  "\u0636": "d",
  "\u0637": "t",
  "\u0638": "z",
  "\u0639": "a",
  "\u063a": "gh",
  "\u0641": "f",
  "\u0642": "q",
  "\u0643": "k",
  "\u0644": "l",
  "\u0645": "m",
  "\u0646": "n",
  "\u0647": "h",
  "\u0648": "u",
  "\u0649": "a",
  "\u064a": "i",
  "\u0671": "a",
  "\u067e": "p",
  "\u0686": "ch",
  "\u0698": "zh",
  "\u06af": "g",
};

const commonNameMap: Record<string, string> = {
  "\u0627\u062d\u0645\u062f": "Ahmed",
  "\u0627\u062d\u0645\u062f \u0627\u0644\u0645\u062d\u0645\u062f": "Ahmed Al-Mohammad",
  "\u0627\u0628\u0631\u0627\u0647\u064a\u0645": "Ibrahim",
  "\u0627\u0644\u0631\u062d\u0645\u0646": "Al-Rahman",
  "\u0627\u0644\u0644\u0647": "Allah",
  "\u0627\u0645\u064a\u0646": "Amin",
  "\u0627\u064a\u0645\u0627\u0646": "Iman",
  "\u062e\u0627\u0644\u062f": "Khalid",
  "\u062e\u062f\u064a\u062c\u0629": "Khadija",
  "\u062c\u0645\u0627\u0644": "Jamal",
  "\u0637\u0627\u0631\u0642": "Tariq",
  "\u0645\u0646\u0635\u0648\u0631": "Mansour",
  "\u0627\u0644\u062d\u0633\u0646": "Al-Hassan",
  "\u0632\u0647\u0631\u0627\u0621": "Zahra",
  "\u0627\u0644\u0632\u0647\u0631\u0627\u0621": "Al-Zahra",
  "\u0632\u064a\u0646\u0628": "Zainab",
  "\u0633\u0627\u0631\u0629": "Sarah",
  "\u0639\u0627\u0626\u0634\u0629": "Aisha",
  "\u0639\u0628\u062f": "Abd",
  "\u0639\u0628\u062f\u0627\u0644\u0631\u062d\u0645\u0646": "Abdulrahman",
  "\u0639\u0628\u062f\u0627\u0644\u0639\u0632\u064a\u0632": "Abdulaziz",
  "\u0639\u0628\u062f\u0627\u0644\u0644\u0647": "Abdullah",
  "\u0639\u0628\u062f \u0627\u0644\u0644\u0647": "Abdullah",
  "\u0639\u0644\u064a": "Ali",
  "\u0639\u0645\u0631": "Omar",
  "\u0639\u062b\u0645\u0627\u0646": "Uthman",
  "\u0641\u0627\u0637\u0645\u0629": "Fatima",
  "\u0645\u062d\u0645\u062f": "Mohammad",
  "\u0645\u062d\u0645\u0648\u062f": "Mahmoud",
  "\u0645\u0631\u064a\u0645": "Maryam",
  "\u0645\u0635\u0637\u0641\u0649": "Mustafa",
  "\u0645\u0646\u0649": "Mona",
  "\u0646\u0648\u0631": "Nour",
  "\u0647\u062f\u0649": "Huda",
  "\u0644\u064a\u0644\u0649": "Layla",
  "\u0631\u064a\u0645": "Reem",
  "\u0641\u0647\u062f": "Fahd",
  "\u064a\u0627\u0633\u0645\u064a\u0646": "Yasmin",
  "\u064a\u0648\u0633\u0641": "Yusuf",
  "\u062d\u0633\u0646": "Hassan",
  "\u062d\u0633\u064a\u0646": "Hussein",
};

const stripArabicMarks = (text: string) =>
  text
    .replace(/\u0640/g, "")
    .replace(/[\u064b-\u065f\u0670]/g, "")
    .replace(/\u0671/g, "\u0627")
    .replace(/[\u0622\u0623\u0625]/g, "\u0627");

const titleCase = (text: string) =>
  text
    .toLocaleLowerCase("en")
    .replace(/(^|[\s-'’])([a-z])/g, (_match, separator: string, letter: string) =>
      `${separator}${letter.toLocaleUpperCase("en")}`,
    );

const transliterateWord = (word: string): string => {
  const normalizedWord = stripArabicMarks(word);
  const knownName = commonNameMap[normalizedWord];
  if (knownName) return knownName;

  if (normalizedWord.startsWith("\u0627\u0644") && normalizedWord.length > 2) {
    return `Al-${transliterateWord(normalizedWord.slice(2))}`;
  }

  const characters = [...word];
  let transliterated = "";
  let previousArabicLetter = "";
  characters.forEach((character, index) => {
    if (character === "\u0651") {
      transliterated += previousArabicLetter;
      return;
    }

    if (character === "\u0629") {
      const isWordFinal = characters
        .slice(index + 1)
        .every((nextCharacter) => /[.,،؛:!?؟)\]}]/u.test(nextCharacter));
      const mappedCharacter = isWordFinal ? "a" : "t";
      transliterated += mappedCharacter;
      previousArabicLetter = mappedCharacter;
      return;
    }

    const diacritic = diacriticMap[character];
    if (diacritic !== undefined) {
      transliterated += diacritic;
      return;
    }

    const mappedCharacter =
      (character === "\u0648" && index === 0
        ? "w"
        : character === "\u064a" && index === 0
          ? "y"
          : letterMap[character]) ?? character;
    transliterated += mappedCharacter;
    if (letterMap[character] !== undefined) previousArabicLetter = mappedCharacter;
  });
  return transliterated;
};

export const containsArabicText = (text: string): boolean =>
  arabicCharacterPattern.test(text);

export const transliterateArabicToLatin = (text: string): string => {
  if (!containsArabicText(text)) return text;

  const exactName = commonNameMap[stripArabicMarks(text)];
  if (exactName) return titleCase(exactName);

  const transliterated = text.replace(/[^\s]+/g, transliterateWord);
  return titleCase(transliterated);
};

export const formatDisplayName = (name: string, lang: string): string => {
  if (!lang.toLowerCase().startsWith("en") || !containsArabicText(name)) {
    return name;
  }
  return transliterateArabicToLatin(name);
};

type TranslationLanguage = "ar" | "en";

interface LocalTranslator {
  translate(text: string): Promise<string>;
}

interface LocalTranslatorFactory {
  create(options: {
    sourceLanguage: TranslationLanguage;
    targetLanguage: TranslationLanguage;
  }): Promise<LocalTranslator>;
}

const translationCachePrefix = "auto-localized-text:";
const translationRequests = new Map<string, Promise<string>>();
const localTranslators = new Map<string, Promise<LocalTranslator>>();

const hasLatinText = (text: string) => /[A-Za-z]/.test(text);

const getTextLanguage = (text: string): TranslationLanguage | null => {
  if (containsArabicText(text)) return "ar";
  if (hasLatinText(text)) return "en";
  return null;
};

const getCacheKey = async (
  text: string,
  sourceLanguage: TranslationLanguage,
  targetLanguage: TranslationLanguage,
): Promise<string | null> => {
  try {
    const digest = await globalThis.crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(`${sourceLanguage}\u0000${targetLanguage}\u0000${text}`),
    );
    const hash = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    return `${translationCachePrefix}${hash}`;
  } catch {
    return null;
  }
};

const readCachedText = (cacheKey: string | null): string | null => {
  if (!cacheKey) return null;
  try {
    return window.localStorage.getItem(cacheKey);
  } catch {
    return null;
  }
};

const cacheText = (cacheKey: string | null, text: string) => {
  if (!cacheKey) return;
  try {
    window.localStorage.setItem(cacheKey, text);
  } catch {
    // Translation remains available even when browser storage is disabled.
  }
};

const isObjectLike = (value: unknown): value is object =>
  (typeof value === "object" && value !== null) || typeof value === "function";

const isTranslatorFactory = (
  value: unknown,
): value is LocalTranslatorFactory =>
  isObjectLike(value) && typeof Reflect.get(value, "create") === "function";

const isTranslator = (value: unknown): value is LocalTranslator =>
  isObjectLike(value) && typeof Reflect.get(value, "translate") === "function";

const getLocalTranslator = async (
  sourceLanguage: TranslationLanguage,
  targetLanguage: TranslationLanguage,
): Promise<LocalTranslator> => {
  const key = `${sourceLanguage}-${targetLanguage}`;
  const existingTranslator = localTranslators.get(key);
  if (existingTranslator) return existingTranslator;

  const translatorApi = Reflect.get(window, "Translator");
  if (!isTranslatorFactory(translatorApi)) {
    throw new Error("On-device translation is unavailable.");
  }

  const translatorPromise = translatorApi.create({
    sourceLanguage,
    targetLanguage,
  });
  localTranslators.set(key, translatorPromise);
  try {
    const translator = await translatorPromise;
    if (!isTranslator(translator)) {
      throw new Error("The browser returned an invalid translator.");
    }
    return translator;
  } catch (error) {
    localTranslators.delete(key);
    throw error;
  }
};

const translateAndCache = async (
  text: string,
  sourceLanguage: TranslationLanguage,
  targetLanguage: TranslationLanguage,
): Promise<string> => {
  const cacheKey = await getCacheKey(text, sourceLanguage, targetLanguage);
  const cachedText = readCachedText(cacheKey);
  if (cachedText !== null) return cachedText;

  const requestKey = cacheKey ?? `${sourceLanguage}:${targetLanguage}:${text}`;
  const existingRequest = translationRequests.get(requestKey);
  if (existingRequest) return existingRequest;

  const request = (async () => {
    const translator = await getLocalTranslator(sourceLanguage, targetLanguage);
    const translatedText = await translator.translate(text);
    if (typeof translatedText !== "string" || !translatedText.trim()) return text;
    cacheText(cacheKey, translatedText);
    return translatedText;
  })();
  translationRequests.set(requestKey, request);
  try {
    return await request;
  } finally {
    translationRequests.delete(requestKey);
  }
};

export const useAutoLocalizedText = (text: string): string => {
  const { i18n } = useTranslation();
  const targetLanguage: TranslationLanguage = i18n.language.startsWith("ar")
    ? "ar"
    : "en";
  const sourceLanguage = getTextLanguage(text);
  const [localizedText, setLocalizedText] = useState<{
    sourceText: string;
    targetLanguage: TranslationLanguage;
    value: string;
  } | null>(null);

  useEffect(() => {
    let isActive = true;
    if (!sourceLanguage || sourceLanguage === targetLanguage) return;

    void translateAndCache(text, sourceLanguage, targetLanguage)
      .then((value) => {
        if (isActive) {
          setLocalizedText({
            sourceText: text,
            targetLanguage,
            value,
          });
        }
      })
      .catch(() => {
        if (isActive) {
          setLocalizedText({
            sourceText: text,
            targetLanguage,
            value: text,
          });
        }
      });

    return () => {
      isActive = false;
    };
  }, [sourceLanguage, targetLanguage, text]);

  return localizedText?.sourceText === text &&
    localizedText.targetLanguage === targetLanguage
    ? localizedText.value
    : text;
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: getSavedLanguage(),
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false
    }
  });

i18n.on('languageChanged', (lng) => {
  applyDocumentLanguage(lng);
});

applyDocumentLanguage(i18n.language || getSavedLanguage());

export default i18n;