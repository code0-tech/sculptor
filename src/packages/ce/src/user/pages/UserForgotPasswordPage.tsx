"use client";

import React from "react";
import {Button, EmailInput, emailValidation, Text, useForm, useService} from "@code0-tech/pictor";
import {UserService} from "@edition/user/services/User.service";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useUserCaptcha} from "@edition/user/hooks/User.captcha.hook";
import {UserCaptchaComponent} from "@edition/user/components/UserCaptchaComponent";

export const UserForgotPasswordPage: React.FC = () => {
    
    const userService = useService(UserService)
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
    const router = useRouter()
    const [hydrated, setHydrated] = React.useState(false)
    const initialValues = React.useMemo(() => ({email: null}), [])

    const [inputs, validate] = useForm({
        useInitialValidation: false,
        initialValues,
        validate: {
            email: (value) => {
                if (!value) return "Email is required"
                if (!emailValidation(value)) return "Please provide a valid email"
                return null
            }
        },
        onSubmit: (values) => {
            if (!values.email || captchaPending) return
            startTransition(async () => {
                await userService.usersPasswordResetRequest({
                    email: (values.email as unknown as string),
                    captcha,
                }).then(payload => {
                    resetCaptcha()
                    if ((payload?.errors?.length ?? 0) <= 0) {
                        router.push("/password/reset?passwordReset=true")
                    }
                })
            })
        }
    })

    // Match the disabled server markup even when the CAPTCHA settings are already cached.
    React.useEffect(() => setHydrated(true), [])

    return <>
        <Text mb={0.7} size={"lg"} hierarchy={"primary"} display={"block"}>
            Forgot your password?
        </Text>
        <Text mb={1.3} size={"md"} hierarchy={"tertiary"} display={"block"}>
            Build high-class workflows, endpoints and software without coding
        </Text>
        <EmailInput data-qa-selector={"auth-password-email"} placeholder={"Email"} {...inputs.getInputProps("email")}/>
        <div style={{marginBottom: "1.3rem"}}/>
        <UserCaptchaComponent provider={captchaProvider} resetKey={captchaResetKey} onTokenChange={setCaptchaToken}
                              status={captchaStatus} onRetry={retryCaptchaLookup}/>
        <Button data-qa-selector={"auth-password-send"} color={"info"} w={"100%"} mb={1.3}
                disabled={!hydrated || loading || captchaPending} onClick={validate}>
            Send reset token
        </Button>
        <Text display={"flex"} hierarchy={"tertiary"} size={"md"}>
            Didn't forget your password?
            <Link href={`/login`}>
                <Text ml={0.35} hierarchy={"primary"} display={"flex"} size={"md"}>
                    Log in
                </Text>
            </Link>
        </Text>
    </>
}
