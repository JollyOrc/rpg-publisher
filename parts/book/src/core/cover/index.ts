// US-011: the cover (pure core). See the files for the acceptance criteria.
export {
  cropMessage,
  cropPercent,
  fillArea,
  fillWidth,
  mmForMessage,
  type PageMm,
} from './crop';
export {emitCoverPages, type CoverPagesOptions} from './emit';
export {findCoverImage, type CoverCandidate} from './find';
export {DEFAULT_COVER, type CoverMode, type CoverSettings} from './types';
