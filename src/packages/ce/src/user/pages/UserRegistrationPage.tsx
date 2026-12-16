"use client";

import React from "react";
import {
    Button,
    EmailInput,
    emailValidation,
    Flex,
    PasswordInput,
    passwordValidation,
    Spacing,
    Text,
    TextInput,
    useForm,
    useService,
    useStore
} from "@code0-tech/pictor";
import Link from "next/link";
import {UserService} from "@edition/user/services/User.service";
import {useRouter} from "next/navigation";
import {setUserSession} from "@edition/user/hooks/User.session.hook";
import {IdentityProviderButtonsComponent} from "@edition/user/components/IdentityProviderButtonsComponent";
import {UserLegalConsentCheckboxComponent} from "@edition/user/components/UserLegalConsentCheckboxComponent";
import {ApplicationService} from "@edition/application/services/Application.service";
import {IdentityProviderBasic} from "@code0-tech/sagittarius-graphql-types";
import {useOnboardingStore} from "@edition/onboarding/hooks/Onboarding.state.hook";
import {useUserCaptcha} from "@edition/user/hooks/User.captcha.hook";
import {UserCaptchaComponent} from "@edition/user/components/UserCaptchaComponent";

export const UserRegistrationPage: React.FC = () => {

    const userService = useService(UserService)
    const applicationService = useService(ApplicationService)
    const applicationStore = useStore(ApplicationService)
    const router = useRouter()
    const startOnboarding = useOnboardingStore(state => state.start)
    const {
        captchaProvider,
        captchaResetKey,
        captcha,
        captchaPending,
        captchaStatus,
        setCaptchaToken,
        resetCaptcha,
        retryCaptchaLookup
    } = useUserCaptcha()
    const [loading, startTransition] = React.useTransition()

    const legalConsentRequired = React.useMemo(
        () => {
            const application = applicationService.get()
            return !!application?.privacyUrl || !!application?.termsAndConditionsUrl
        },
        [applicationStore]
    )

    const providers = React.useMemo<IdentityProviderBasic[]>(
        () => (applicationService.get()?.identityProviders?.nodes ?? []).filter((node): node is IdentityProviderBasic => !!node),
        [applicationStore]
    )

    const initialValues = React.useMemo(() => ({
        email: null,
        username: null,
        password: null,
        repeatPassword: null,
        legalConsent: false,
    }), [])

    const [inputs, validate] = useForm({
        useInitialValidation: false,
        initialValues,
        validate: {
            email: (value) => {
                if (!value) return "Email is required"
                if (!emailValidation(value)) return "Please provide a valid email"
                return null
            },
            username: (value) => {
                if (!value) return "Username is required"
                return null
            },
            password: passwordValidation,
            repeatPassword: (value, values) => {
                if (passwordValidation(value) != null) return passwordValidation(value)
                if (value != values?.password) return "Passwords do not match"
                return null
            },
            legalConsent: (value) => {
                if (legalConsentRequired && value !== true) return "Please accept the privacy policy and terms & conditions"
                return null
            }
        },
        onSubmit: (values) => {
            if (!values.email || !values.username || !values.password || !values.repeatPassword || captchaPending) return
            startTransition(async () => {
                await userService.usersRegister({
                    passwordRepeat: (values.repeatPassword as unknown as string),
                    password: (values.password as unknown as string),
                    email: (values.email as unknown as string),
                    username: (values.username as unknown as string),
                    captcha,
                }).then(payload => {
                    resetCaptcha()
                    if (payload?.userSession) {
                        setUserSession(payload.userSession)
                        startOnboarding()
                        router.push("/")
                        router.refresh()
                    }
                })
            })
        }
    })

    return <>
        <Text mb={0.7} size={"lg"} hierarchy={"primary"} display={"block"}>
            Sign up to CodeZero
        </Text>
        <Text mb={1.3} size={"md"} hierarchy={"tertiary"} display={"block"}>
            Build high-class workflows, endpoints and software without coding
        </Text>
        <Flex style={{gap: "1.3rem", flexWrap: "wrap"}}>
            {/**@ts-ignore**/}
            <EmailInput data-qa-selector={"auth-register-email"} wrapperComponent={{style: {flex: "1 1 12rem"}}}
                        placeholder={"Email"} {...inputs.getInputProps("email")}/>
            {/**@ts-ignore**/}
            <TextInput data-qa-selector={"auth-register-username"} wrapperComponent={{style: {flex: "1 1 12rem"}}}
                       placeholder={"Username"}
                       w={"100%"} {...inputs.getInputProps("username")}/>
        </Flex>
        <div style={{marginBottom: "1.3rem"}}/>
        <PasswordInput data-qa-selector={"auth-register-password"} placeholder={"Password"}
                       onChange={() => validate("password")}
                       {...inputs.getInputProps("password")}/>
        <div style={{marginBottom: "1.3rem"}}/>
        <PasswordInput data-qa-selector={"auth-register-repeat-password"} placeholder={"Repeat password"}
                       onChange={() => validate("repeatPassword")}
                       {...inputs.getInputProps("repeatPassword")}/>
        <div style={{marginBottom: "1.3rem"}}/>
        {legalConsentRequired ? (
            <>
                <UserLegalConsentCheckboxComponent {...inputs.getInputProps("legalConsent")}/>
                <div style={{marginBottom: "1.3rem"}}/>
            </>
        ) : null}
        <UserCaptchaComponent provider={captchaProvider} resetKey={captchaResetKey} onTokenChange={setCaptchaToken}
                              status={captchaStatus} onRetry={retryCaptchaLookup}/>
        <Button data-qa-selector={"auth-register-send"} color={"info"} w={"100%"} mb={1.3}
                disabled={loading || captchaPending} onClick={validate}>
            Sign up
        </Button>
        {
            providers.length > 0 ? (
                <>
                    <div style={{display: "flex", alignItems: "center", gap: "0.75rem"}}>
                        <div style={{flex: 1, borderTop: "1px solid rgba(255,255,255, .1)"}}/>
                        <Text size={"md"} hierarchy={"tertiary"}>
                            or sign up with
                        </Text>
                        <div style={{flex: 1, borderTop: "1px solid rgba(255,255,255, .1)"}}/>
                    </div>
                    <Spacing spacing={"md"}/>
                </>
            ) : null
        }
        <IdentityProviderButtonsComponent intent={"register"}/>
        <Text display={"flex"} hierarchy={"tertiary"} size={"md"}>
            Have an account
            <Link href={`/login`}>
                <Text ml={0.35} hierarchy={"primary"} display={"flex"} size={"md"}>
                    Log in
                </Text>
            </Link>
        </Text>
    </>
}