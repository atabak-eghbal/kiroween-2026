// The revived fork ships no types; this covers the one function the demo uses.
declare module 'handlebars-layouts' {
  import type Handlebars from 'handlebars';
  const layouts: { register(handlebars: typeof Handlebars): Record<string, unknown> };
  export default layouts;
}
