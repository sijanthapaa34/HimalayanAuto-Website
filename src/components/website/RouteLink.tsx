
'use client';

import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from 'react';
import { useApp } from '@/components/providers/AppProvider';
import type { WebsiteRoute } from '@/lib/types';
import { routeHref } from '@/lib/website-routes';

export function RouteLink({
  route,
  children,
  onClick,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  route: WebsiteRoute;
  children: ReactNode;
}) {
  const { navigate } = useApp();
  const href = routeHref(route);

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);

    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      props.target === '_blank'
    ) {
      return;
    }

    event.preventDefault();
    navigate(route);
  }

  return (
    <a {...props} href={href} onClick={handleClick}>
      {children}
    </a>
  );
}
