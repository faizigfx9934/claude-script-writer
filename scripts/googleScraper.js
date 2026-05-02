import axios from 'axios';
import * as cheerio from 'cheerio';

export class GoogleScraper {
  constructor() {
    this.headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.5',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
    };
  }

  async searchGoogle(query, resultsLimit = 5) {
    try {
      const encodedQuery = encodeURIComponent(query);
      const url = `https://www.google.com/search?q=${encodedQuery}&num=10&hl=en`;

      const response = await axios.get(url, {
        headers: this.headers,
        timeout: 15000
      });

      const $ = cheerio.load(response.data);
      const results = [];

      // Try multiple selectors Google uses
      const selectors = ['div.g', 'div[data-sokoban-container]', 'div.tF2Cxc', 'div.yuRUbf'];

      for (const selector of selectors) {
        $(selector).each((i, el) => {
          if (results.length >= resultsLimit) return;

          const titleEl = $(el).find('h3').first();
          const linkEl = $(el).find('a[href]').first();
          const descEl = $(el).find('div[data-sncf], div.VwiC3b, span.aCOpRe').first();

          const title = titleEl.text().trim();
          const href = linkEl.attr('href');
          const desc = descEl.text().trim();

          if (title && href && href.startsWith('http') && !href.includes('google.com')) {
            results.push({ title, url: href, description: desc || '' });
          }
        });

        if (results.length > 0) break;
      }

      // Last resort: find all external links
      if (results.length === 0) {
        $('a[href]').each((i, el) => {
          if (results.length >= resultsLimit) return;
          const href = $(el).attr('href');
          const text = $(el).text().trim();
          if (href && href.startsWith('http') && !href.includes('google.com') && text.length > 10) {
            results.push({ title: text, url: href, description: '' });
          }
        });
      }

      console.log(`Found ${results.length} search results`);
      return results;
    } catch (error) {
      console.error('Google search error:', error.message);
      return [];
    }
  }

  async fetchPageContent(url) {
    try {
      const response = await axios.get(url, {
        headers: this.headers,
        timeout: 10000
      });

      const $ = cheerio.load(response.data);

      // Remove noise
      $('script, style, nav, footer, header, iframe, .ad, #ad').remove();

      const text = $('article, main, .content, .post, body').first().text()
        .replace(/\s+/g, ' ')
        .trim()
        .substring(0, 4000);

      return { url, content: text, title: $('title').text().trim() };
    } catch (error) {
      console.error(`Error fetching ${url}:`, error.message);
      return null;
    }
  }

  async gatherResearch(topic, numberOfSources = 3) {
    console.log(`Searching for research on: ${topic}`);
    const searchResults = await this.searchGoogle(topic, numberOfSources);

    if (searchResults.length === 0) {
      console.warn('No search results found — will rely on Claude\'s built-in knowledge');
      return { topic, sources: [] };
    }

    const sources = [];
    for (const result of searchResults) {
      console.log(`Fetching: ${result.url}`);
      const content = await this.fetchPageContent(result.url);
      if (content && content.content.length > 100) {
        sources.push({
          title: result.title,
          url: result.url,
          excerpt: result.description,
          content: content.content
        });
      }
    }

    console.log(`✓ Found ${sources.length} sources with content`);
    return { topic, sources };
  }
}

export default GoogleScraper;
