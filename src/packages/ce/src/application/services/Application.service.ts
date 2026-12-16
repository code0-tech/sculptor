import {ReactiveArrayService, ReactiveArrayStore} from "@code0-tech/pictor";
import {
    Application as SApplication,
    ApplicationSettingsUpdateInput,
    ApplicationSettingsUpdatePayload,
    Mutation,
    Query
} from "@code0-tech/sagittarius-graphql-types";
import {Payload, View} from "@code0-tech/pictor/dist/utils/view";
import {GraphqlClient} from "@core/util/graphql-client";
import applicationQuery from "@edition/application/services/queries/Application.query.graphql"
import applicationUpdateMutation from "@edition/application/services/mutations/Application.update.mutation.graphql"
import identityProviderLoginUrlQuery from "@edition/application/services/queries/IdentityProviderLoginUrl.query.graphql"

export type Application = SApplication & Payload

export class ApplicationService extends ReactiveArrayService<Application> {

    protected readonly client: GraphqlClient

    constructor(client: GraphqlClient, store: ReactiveArrayStore<View<Application>>) {
        super(store);
        this.client = client
    }


    get(): SApplication {

        const application = super.get(0)

        if (!application) {
            this.client.query<Query>({
                query: applicationQuery
            }).then(res => {
                const app = res.data?.application
                if (app) this.set(0, new View(app as Application))
            })
        }

        return application

    }

    /**
     * Loads the application and resolves once it is stored. Unlike {@link get}, failures
     * are surfaced by rejecting, so callers can distinguish "not loaded yet" from "failed".
     */
    async load(forceNetwork: boolean = false): Promise<SApplication> {
        const cached = super.get(0)
        if (cached && !forceNetwork) return cached

        const res = await this.client.query<Query>({
            query: applicationQuery,
            ...(forceNetwork ? {fetchPolicy: "network-only" as const} : {})
        })

        const app = res.data?.application
        if (!app) throw res.error ?? new Error("Application could not be loaded")

        this.set(0, new View(app as Application))
        return app as SApplication
    }

    async applicationUpdate(payload: ApplicationSettingsUpdateInput): Promise<ApplicationSettingsUpdatePayload | undefined> {
        const result = await this.client.mutate<Mutation, ApplicationSettingsUpdateInput>({
            mutation: applicationUpdateMutation,
            variables: {
                ...payload
            }
        })

        if (result.data && result.data.applicationSettingsUpdate && result.data.applicationSettingsUpdate.applicationSettings) {
            const application = this.get()
            const errored = (result.data.applicationSettingsUpdate.errors?.length ?? 0) > 0
            const identityProviders = payload.identityProviders != null && !errored
                ? {
                    ...application.settings?.identityProviders,
                    __typename: "IdentityProviderConnection",
                    count: payload.identityProviders.length,
                    nodes: payload.identityProviders.map(input => ({
                        __typename: "IdentityProvider",
                        id: input.id,
                        type: input.type,
                        config: input.config ? {
                            __typename: input.type === "SAML"
                                ? "SamlIdentityProviderConfig"
                                : "OidcIdentityProviderConfig",
                            ...input.config
                        } : null
                    }))
                }
                : application.settings?.identityProviders

            this.set(0, new View({
                ...application,
                legalNoticeUrl: result.data.applicationSettingsUpdate.applicationSettings.legalNoticeUrl,
                privacyUrl: result.data.applicationSettingsUpdate.applicationSettings.privacyUrl,
                termsAndConditionsUrl: result.data.applicationSettingsUpdate.applicationSettings.termsAndConditionsUrl,
                settings: {
                    ...result.data.applicationSettingsUpdate.applicationSettings,
                    identityProviders
                }
            } as Application))

        }

        return result.data?.applicationSettingsUpdate ?? undefined
    }

    async getIdentityProviderLoginUrl(id: string): Promise<string | undefined> {
        const result = await this.client.query<Query>({
            query: identityProviderLoginUrlQuery,
            variables: {id}
        })

        return result.data?.application?.identityProviderLoginUrl ?? undefined
    }
}