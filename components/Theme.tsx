'use client';
import {useEffect,useState} from 'react';
export function Theme(){
  const [dark,setDark]=useState(false);
  useEffect(()=>{
    const choice=localStorage.getItem('smart-theme');
    const value=choice?choice==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme=value?'dark':'light';setDark(value);
  },[]);
  return <button className="theme-switch" aria-pressed={dark} onClick={()=>{
    const theme=dark?'light':'dark';document.documentElement.dataset.theme=theme;localStorage.setItem('smart-theme',theme);setDark(!dark);
  }}>{dark?'☾ Tema escuro':'☀ Tema claro'}</button>;
}
