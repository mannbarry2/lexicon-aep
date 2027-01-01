import { Request } from 'express';

// List of common social media crawler user agents
const SOCIAL_CRAWLER_AGENTS = [
  'facebookexternalhit',
  'Facebot',
  'linkedinbot',
  'LinkedInBot',
  'twitterbot',
  'whatsapp',
  'Whatsapp',
  'telegram',
  'discord',
  'slackbot',
  'LinkedInApp',
  'Twitterbot',
  'Discordbot',
  'Instagram',
  'viber',
  'WhatsApp'
];

// Check if the request is coming from a social media crawler
export function isSocialMediaCrawler(req: Request): boolean {
  const userAgent = req.get('user-agent') || '';
  const referer = req.get('referer') || '';
  
  // Check user agent
  const isAgentMatch = SOCIAL_CRAWLER_AGENTS.some(agent => 
    userAgent.toLowerCase().includes(agent.toLowerCase())
  );
  
  // Also check referer as some crawlers don't clearly identify in user agent
  const isRefererMatch = SOCIAL_CRAWLER_AGENTS.some(agent => 
    referer.toLowerCase().includes(agent.toLowerCase())
  );
  
  // Additional check for WhatsApp which might use regular browsers with certain headers
  const isWhatsAppWithoutUserAgent = referer.toLowerCase().includes('whatsapp') || 
                                    req.get('x-forwarded-for') === 'whatsapp';
  
  return isAgentMatch || isRefererMatch || isWhatsAppWithoutUserAgent;
}

// Check if a request is from a LinkedIn bot specifically
export function isLinkedInBot(req: Request): boolean {
  const userAgent = req.get('user-agent') || '';
  return userAgent.toLowerCase().includes('linkedinbot') || 
         userAgent.toLowerCase().includes('linkedinapp');
}

// Check if request is from WhatsApp specifically
export function isWhatsAppCrawler(req: Request): boolean {
  const userAgent = req.get('user-agent') || '';
  const referer = req.get('referer') || '';
  
  return userAgent.toLowerCase().includes('whatsapp') || 
         referer.toLowerCase().includes('whatsapp');
}
