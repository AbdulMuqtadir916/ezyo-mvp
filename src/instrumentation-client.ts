import * as Sentry from "@sentry/nextjs";
import { initAnalytics } from "@/lib/analytics";
import { sentryOptions } from "@/lib/sentry-options";
import { rememberShopCode } from "@/lib/shop-code";

Sentry.init(sentryOptions);
initAnalytics();
rememberShopCode(window.location.search);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
