// Extract of components/OrderManagement.tsx. Change only the lines between the region markers.

//==== region s01-import ====
import { useLanguage } from '../contexts/LanguageContext';
//==== end s01-import ====

// inside the component:
//==== region s02-language ====
  const { language } = useLanguage();
//==== end s02-language ====

// inside the save handler, in `catch (err) { ... }`:
//==== region s03-refusal ====
      if (err && err.code === 'STALE_COPY') {
        setMessage({ type: 'error', text: String((language === 'ar' && err.errorAr) || err.message) });
        await fetchData();
        return;
      }
//==== end s03-refusal ====
