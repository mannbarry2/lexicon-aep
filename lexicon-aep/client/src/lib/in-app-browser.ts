/**
 * True inside the small browser that apps such as LinkedIn and Instagram open links in.
 * Google does not allow sign-in there, so those readers need to open the page in a full browser.
 */
export function isInAppBrowser(userAgent = navigator.userAgent): boolean {
  const named = /LinkedInApp|Instagram|FBAN|FBAV|FB_IAB|Twitter|Snapchat|Pinterest\/|TikTok|musical_ly|Bytedance|Line\/|MicroMessenger/i;
  const androidWebView = /Android.*; wv\)/i;
  const ios = /iPhone|iPad|iPod/i.test(userAgent);
  return named.test(userAgent) || androidWebView.test(userAgent) || (ios && !/Safari\//i.test(userAgent));
}
