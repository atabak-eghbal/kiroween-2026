import Handlebars from 'handlebars';
import layouts from 'handlebars-layouts';

/** The commit of the revived fork that package.json pins; a test keeps the two in step. */
export const REVIVED_COMMIT = 'ee2107b';
export const TITLE_MAX = 80;
export const BODY_MAX = 400;

export const LAYOUT_TEMPLATE = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>{{#block "title"}}Untitled{{/block}}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:0;color:#231f1a;background:#efe7d6}
header{padding:12px 16px;border-bottom:2px solid #231f1a}h1{margin:0;font-size:20px}
main{padding:12px 16px;white-space:pre-wrap;overflow-wrap:anywhere}</style>
</head>
<body>
<header><h1>{{#block "title"}}Untitled{{/block}}</h1></header>
<main>{{#block "body"}}Nothing here yet.{{/block}}</main>
</body>
</html>`;

export const PAGE_TEMPLATE = `{{#extend "layout"}}
  {{#content "title"}}{{title}}{{/content}}
  {{#content "body"}}{{body}}{{/content}}
{{/extend}}`;

// A private environment keeps the helpers off the global Handlebars object.
const hbs = Handlebars.create();
layouts.register(hbs);
hbs.registerPartial('layout', LAYOUT_TEMPLATE);
const page = hbs.compile(PAGE_TEMPLATE);

/** Cuts to at most `max` code points, so a surrogate pair is never split. */
export const cap = (text: string, max: number): string => {
  const points = Array.from(text);
  return points.length <= max ? text : points.slice(0, max).join('');
};

export type DemoInput = { title: string; body: string };

/** Renders the page through the revived `extend` and `content` helpers. User text only reaches `{{x}}`, which escapes it. */
export const renderDemo = (input: DemoInput): string => page({ title: cap(input.title, TITLE_MAX), body: cap(input.body, BODY_MAX) });
