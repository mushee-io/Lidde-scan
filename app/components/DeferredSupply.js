"use client";
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
const Supply = dynamic(() => import('./SupplyAnalytics'));
export default function DeferredSupply() {
 const ref = useRef(null), [visible, setVisible] = useState(false);
 useEffect(() => {
   if (!('IntersectionObserver' in window)) { setVisible(true); return; }
   const observer = new IntersectionObserver(entries => {
     if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
   }, { rootMargin: '300px' });
   observer.observe(ref.current);
   return () => observer.disconnect();
 }, []);
 return <div ref={ref} style={{ minHeight: 260 }}>{visible ? <Supply /> : <span className="caption">Supply analytics</span>}</div>;
}
