import { analyzeInput } from './analyzer.js';
import { renderPrompt } from './templates.js';

export function generateHandoffPrompt(input, options = {}) {
  const analysis = analyzeInput(input, options);
  return renderPrompt(analysis, options);
}
