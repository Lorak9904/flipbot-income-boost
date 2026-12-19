import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App from '../src/App';
import { setBuildLanguage, type Language } from '../src/components/language-utils';

export function renderPublic(path: string, language: Language) {
  setBuildLanguage(language);
  return renderToString(
    <StaticRouter location={path}>
      <App />
    </StaticRouter>,
  );
}
