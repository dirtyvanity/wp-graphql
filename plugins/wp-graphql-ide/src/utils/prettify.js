/**
 * Formatters behind the Prettify button and its shortcut.
 *
 * GraphQL goes through Prettier's GraphQL printer, which keeps `#`
 * comments (graphql-js's `print()` drops them), the same formatter
 * GraphiQL uses. Prettier is loaded on first use, so it stays out of
 * the IDE's initial bundle.
 */

import { parse } from 'graphql';

/**
 * Format a GraphQL document, keeping its comments.
 *
 * @param {string} query GraphQL document text.
 * @return {Promise<string>} The formatted document, or the input
 *                           unchanged when it doesn't parse.
 */
export async function prettifyGraphQL(query) {
	if (typeof query !== 'string' || query.trim() === '') {
		return query;
	}
	try {
		// Prettier's parser is looser than the spec (it accepts an empty
		// selection set), so check the document with graphql-js first and
		// leave anything it rejects alone, as the old `print(parse())` did.
		parse(query);
		const [prettier, graphqlPlugin] = await Promise.all([
			import('prettier/standalone'),
			import('prettier/plugins/graphql'),
		]);
		const formatted = await prettier.format(query, {
			parser: 'graphql',
			plugins: [graphqlPlugin.default ?? graphqlPlugin],
		});
		// Prettier ends the file with a newline; the editor never did.
		return formatted.replace(/\n$/, '');
	} catch (error) {
		// Unparseable input — pass the original through unchanged so
		// the user keeps what they typed and the editor's lint
		// surfaces the real error.
		console.warn('prettifyQuery: input is not parseable GraphQL', error);
		return query;
	}
}

/**
 * Format a JSON pane (variables, headers) with a two-space indent.
 *
 * @param {string} text Pane contents.
 * @return {string} The formatted JSON, or the input unchanged when it
 *                  is empty or doesn't parse.
 */
export function prettifyJSON(text) {
	if (typeof text !== 'string' || text.trim() === '') {
		return text;
	}
	try {
		return JSON.stringify(JSON.parse(text), null, 2);
	} catch {
		return text;
	}
}
