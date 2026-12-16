import { prettifyGraphQL, prettifyJSON } from '../../../../src/utils/prettify';
import actions from '../../../../src/stores/app/app-store-actions';
import { WELCOME_QUERY } from '../../../../src/stores/document-editor/welcome-query';

describe('prettifyGraphQL', () => {
	it('keeps comments, including the welcome text', async () => {
		const query =
			'# Welcome to WPGraphQL IDE\n#   ⇧⌘P Prettify query\n\nquery   GetPosts{posts{nodes{ # the id\nid title}}}';
		expect(await prettifyGraphQL(query)).toBe(
			[
				'# Welcome to WPGraphQL IDE',
				'#   ⇧⌘P Prettify query',
				'',
				'query GetPosts {',
				'  posts {',
				'    nodes {',
				'      # the id',
				'      id',
				'      title',
				'    }',
				'  }',
				'}',
			].join('\n')
		);
	});

	it('keeps every line of the welcome query (issue 4832)', async () => {
		const comments = (text) =>
			text
				.split('\n')
				.map((line) => line.trim())
				.filter((line) => line.startsWith('#'));
		// The welcome text is comments only, which doesn't parse on its
		// own; prettify it ahead of a query, as the editor holds it.
		const query = `${WELCOME_QUERY}\n{posts{nodes{id}}}`;
		const out = await prettifyGraphQL(query);
		expect(out).toContain('  posts {');
		expect(comments(out)).toEqual(comments(WELCOME_QUERY));
		expect(comments(out).length).toBeGreaterThan(3);
	});

	it('leaves a document that does not parse as it is', async () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
		expect(await prettifyGraphQL('{ posts { ')).toBe('{ posts { ');
		warn.mockRestore();
	});

	it('leaves an empty selection set alone, which Prettier would accept', async () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
		expect(await prettifyGraphQL('{ posts { } }')).toBe('{ posts { } }');
		warn.mockRestore();
	});
});

describe('prettifyJSON', () => {
	it('indents with two spaces', () => {
		expect(prettifyJSON('{"first":10,"where":{"x":[1,2]}}')).toBe(
			'{\n  "first": 10,\n  "where": {\n    "x": [\n      1,\n      2\n    ]\n  }\n}'
		);
	});

	it('leaves empty or unparseable panes alone', () => {
		expect(prettifyJSON('')).toBe('');
		expect(prettifyJSON('  ')).toBe('  ');
		expect(prettifyJSON('{"first": 10,')).toBe('{"first": 10,');
	});
});

describe('prettifyQuery action', () => {
	const run = async (state, edit) => {
		const calls = [];
		const sel = {
			getQuery: () => state.query,
			getVariables: () => state.variables,
			getHeaders: () => state.headers,
		};
		const dispatch = {
			setQuery: (q) => calls.push(['query', q]),
			setVariables: (v) => calls.push(['variables', v]),
			setHeaders: (h) => calls.push(['headers', h]),
		};
		const pending = actions.prettifyQuery(state.query)({
			dispatch,
			select: sel,
		});
		if (edit) {
			edit(state);
		}
		await pending;
		return calls;
	};

	it('formats the query, the variables and the headers', async () => {
		const calls = await run({
			query: '# keep me\n{posts{nodes{id}}}',
			variables: '{"first":1}',
			headers: '{"X-Test":"1"}',
		});
		expect(calls).toEqual([
			[
				'query',
				'# keep me\n{\n  posts {\n    nodes {\n      id\n    }\n  }\n}',
			],
			['variables', '{\n  "first": 1\n}'],
			['headers', '{\n  "X-Test": "1"\n}'],
		]);
	});

	it('leaves a pane whose JSON does not parse', async () => {
		const calls = await run({
			query: '{ a }',
			variables: '{"first":',
			headers: '',
		});
		expect(calls).toEqual([['query', '{\n  a\n}']]);
	});

	it('does not overwrite a query edited while Prettier loads', async () => {
		const calls = await run(
			{ query: '{a}', variables: '', headers: '' },
			(state) => {
				state.query = '{ b }';
			}
		);
		expect(calls).toEqual([]);
	});

	it('does not overwrite JSON panes edited while Prettier loads', async () => {
		const calls = await run(
			{ query: '{a}', variables: '{"first":1}', headers: '{"X-A":"1"}' },
			(state) => {
				state.variables = '{"first":2}';
				state.headers = '{"X-A":"2"}';
			}
		);
		expect(calls).toEqual([['query', '{\n  a\n}']]);
	});
});
