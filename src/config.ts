import type { SomeCompanionConfigField } from '@companion-module/base'

export type ModuleConfig = {
	host: string
	port: number
}

export type ModuleSecrets = {
	token: string
}

export function GetConfigFields(): SomeCompanionConfigField[] {
	return [
		{
			type: 'static-text',
			id: 'info',
			label: 'Broadcast Replay',
			value:
				'Enter the address of the computer running Broadcast Replay, and the token shown in Broadcast Replay under Settings › API.',
			width: 12,
		},
		{
			type: 'textinput',
			id: 'host',
			label: 'IP address or computer name',
			width: 8,
			default: '127.0.0.1',
			minLength: 1,
		},
		{
			type: 'number',
			id: 'port',
			label: 'Port',
			width: 4,
			min: 1,
			max: 65535,
			default: 7420,
			asInteger: true,
		},
		{
			type: 'secret-text',
			id: 'token',
			label: 'API token',
			width: 12,
			minLength: 1,
		},
	]
}
