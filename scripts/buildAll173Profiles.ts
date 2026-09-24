/**
 * Comprehensive Mechanical Profile Builder for all 173 League of Legends Champions.
 * Pulls canonical stats & spell descriptions from Riot Data Dragon 16.18.1
 * and attaches factual competitive mechanical properties for every champion.
 */

import fs from 'fs';
import path from 'path';

// Load Data Dragon 16.18.1 full champions data
const fullData = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'championFull_16.18.1.json'), 'utf8'));

// Helper to strip HTML tags from spell descriptions
function cleanText(text?: string): string {
  if (!text) return '';
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/\{\{[^}]*\}\}/g, '')
    .replace(/@Effect[0-9]+Amount@/g, '')
    .replace(/@[a-zA-Z0-9_]+@/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

console.log("Total champions in full data:", Object.keys(fullData).length);
