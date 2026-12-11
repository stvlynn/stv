/// <reference types="vitest/config" />
// Tests resolve the same `@shared`, `@entities`… aliases as the site.
import { getViteConfig } from 'astro/config';

export default getViteConfig({ test: {} });
