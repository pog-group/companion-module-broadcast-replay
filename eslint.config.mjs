import { generateEslintConfig } from '@companion-module/tools/eslint/config.mjs'

const base = await generateEslintConfig({
	enableTypescript: true,
})

export default [
	...base,
	{
		// The tests import the built module (dist/) and use dev-only packages.
		files: ['test/**/*.mjs'],
		rules: { 'n/no-unpublished-import': 'off' },
	},
]
