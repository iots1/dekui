import { PHONE_KEYWORD_PATTERN } from './constants/phone-search.constants.ts';

export const isPhoneKeyword = (keyword: string): boolean => PHONE_KEYWORD_PATTERN.test(keyword);
