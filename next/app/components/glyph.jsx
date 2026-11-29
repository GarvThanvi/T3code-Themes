'use client';

import { HugeiconsIcon } from '@hugeicons/react';

/** Hugeicons with the site's default size and stroke. */
export function Icon({ icon, size = 16, strokeWidth = 1.7, className, ...props }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" {...props} />;
}
