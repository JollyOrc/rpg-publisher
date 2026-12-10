// US-004 AC-1 (Publish section), US-006: the publish defaults kept under
// `publish` in data.json. Written with #3; the publish command (#6) reads them.
import {
  DEFAULT_TEMPLATES,
  TEMPLATE_KIND,
  checkTemplate,
  type TemplateKey,
} from './names';

export interface PublishSettings {
  /** Absolute folder of the releases; empty = must be set in the game note. */
  publishFolder: string;
  /** Vault folder of the vault copies; empty = the Compile output folder. */
  vaultFolder: string;
  releaseBookName: string;
  releaseCardsName: string;
  vaultBookName: string;
  vaultCardsName: string;
  /** US-006 AC-4: ask before replacing a release or vault copy. */
  confirmReplace: boolean;
}

export const DEFAULT_PUBLISH: Readonly<PublishSettings> = {
  publishFolder: '',
  vaultFolder: '',
  ...DEFAULT_TEMPLATES,
  confirmReplace: true,
};

/**
 * The publish settings from the raw `publish` value: each key of the right
 * type is kept, a template that `checkTemplate` refuses falls back to its
 * default, anything else gets its default. A fresh object.
 */
export function readPublishSettings(raw: unknown): PublishSettings {
  const out: PublishSettings = {...DEFAULT_PUBLISH};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  const r = raw as Record<string, unknown>;
  if (typeof r.publishFolder === 'string') out.publishFolder = r.publishFolder;
  if (typeof r.vaultFolder === 'string') out.vaultFolder = r.vaultFolder;
  if (typeof r.confirmReplace === 'boolean')
    out.confirmReplace = r.confirmReplace;
  for (const key of Object.keys(DEFAULT_TEMPLATES) as TemplateKey[]) {
    const value = r[key];
    if (
      typeof value === 'string' &&
      checkTemplate(value, TEMPLATE_KIND[key]) === null
    )
      out[key] = value;
  }
  return out;
}
