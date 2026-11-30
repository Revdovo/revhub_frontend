import { Link } from 'react-router';
import { useApp } from '../../context/AppContext';
export const NotFoundPage=()=>{const {language}=useApp();const en=language==='en';return <main className="grid min-h-[55vh] place-items-center px-5 text-center"><div><p className="text-sm font-bold tracking-widest text-blue-700">404</p><h1 className="mt-2 text-2xl font-bold">{en?'This page could not be found':'Không tìm thấy trang này'}</h1><Link to="/" className="mt-5 inline-block rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white">{en?'Return home':'Về trang chủ'}</Link></div></main>};
