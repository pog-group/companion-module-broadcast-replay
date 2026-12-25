import { InstanceBase, InstanceStatus, type SomeCompanionConfigField } from '@companion-module/base'
import { GetConfigFields, type ModuleConfig, type ModuleSecrets } from './config.js'
import { UpdateVariableDefinitions, VariableValues, type VariablesSchema } from './variables.js'
import { UpgradeScripts } from './upgrades.js'
import { UpdateActions, type ActionsSchema } from './actions.js'
import { UpdateFeedbacks, type FeedbacksSchema } from './feedbacks.js'
import { UpdatePresets } from './presets.js'
import { ReplayClient, type ReplayState } from './api.js'

export type ModuleSchema = {
	config: ModuleConfig
	secrets: ModuleSecrets
	actions: ActionsSchema
	feedbacks: FeedbacksSchema
	variables: VariablesSchema
}

export { UpgradeScripts }

export default class ModuleInstance extends InstanceBase<ModuleSchema> {
	config!: ModuleConfig // Setup in init()
	secrets!: ModuleSecrets
	client: ReplayClient | undefined
	/** The last state pushed by Broadcast Replay; undefined while not connected. */
	state: ReplayState | undefined
	#lastValues: Partial<VariablesSchema> = {}
	#label = ''

	constructor(internal: unknown) {
		super(internal)
	}

	async init(config: ModuleConfig, _isFirstInit: boolean, secrets: ModuleSecrets): Promise<void> {
		this.config = config
		this.secrets = secrets
		this.#label = this.label

		this.updateActions()
		this.updateFeedbacks()
		this.updatePresets()
		this.updateVariableDefinitions()
		this.connect()
	}

	async destroy(): Promise<void> {
		this.client?.stop()
		this.client = undefined
	}

	async configUpdated(config: ModuleConfig, secrets: ModuleSecrets): Promise<void> {
		this.config = config
		this.secrets = secrets
		if (this.label !== this.#label) {
			// Presets refer to the variables by the connection's name.
			this.#label = this.label
			this.updatePresets()
		}
		this.connect()
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return GetConfigFields()
	}

	connect(): void {
		this.client?.stop()
		this.setState(undefined)
		const { port } = this.config
		const host = this.config.host?.trim()
		const token = this.secrets?.token ?? ''
		if (!host || !port || !token) {
			this.updateStatus(InstanceStatus.BadConfig, 'Enter the address, port and API token')
			this.client = undefined
			return
		}
		this.client = new ReplayClient({
			host,
			port,
			token,
			log: (level, message) => this.log(level, message),
			onStatus: (status, message) => {
				switch (status) {
					case 'ok':
						this.updateStatus(InstanceStatus.Ok)
						break
					case 'connecting':
						this.updateStatus(InstanceStatus.Connecting)
						break
					case 'auth':
						this.updateStatus(InstanceStatus.AuthenticationFailure, message)
						this.setState(undefined)
						break
					case 'version':
					case 'down':
						this.updateStatus(InstanceStatus.ConnectionFailure, message)
						this.setState(undefined)
						break
				}
			},
			onState: (state) => this.setState(state),
		})
		this.client.start()
	}

	/** What the buttons and variables show; undefined = not connected. */
	private setState(state: ReplayState | undefined): void {
		this.state = state
		const values = VariableValues(state)
		const changed: Partial<VariablesSchema> = {}
		for (const k of Object.keys(values) as (keyof VariablesSchema)[]) {
			if (this.#lastValues[k] !== values[k]) changed[k] = values[k]
		}
		if (Object.keys(changed).length > 0) {
			this.#lastValues = values
			this.setVariableValues(changed)
		}
		this.checkAllFeedbacks()
	}

	updateActions(): void {
		UpdateActions(this)
	}

	updateFeedbacks(): void {
		UpdateFeedbacks(this)
	}

	updatePresets(): void {
		UpdatePresets(this)
	}

	updateVariableDefinitions(): void {
		UpdateVariableDefinitions(this)
	}
}
