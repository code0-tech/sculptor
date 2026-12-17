import {ApolloClient, InMemoryCache} from "@apollo/client";
import {MockLink} from "@apollo/client/testing";
import {View} from "@code0-tech/pictor/dist/utils/view";
import type {NamespaceMember} from "@code0-tech/sagittarius-graphql-types";
import {GraphqlClient} from "@core/util/graphql-client";
import {expect, it} from "vitest";
import {MemberService} from "@edition/member/services/Member.service";
import assignRoles from "@edition/member/services/mutations/Member.assignRoles.mutation.graphql";
import bulkInvite from "@edition/member/services/mutations/Member.bulkInvite.mutation.graphql";

it("lists an invited member with their last saved roles after a rejected change", async () => {
    const namespaceId = "gid://sagittarius/Namespace/1" as const
    const memberId = "gid://sagittarius/NamespaceMember/2" as const
    const userId = "gid://sagittarius/User/3" as const
    const reader = "gid://sagittarius/NamespaceRole/4" as const
    const editor = "gid://sagittarius/NamespaceRole/5" as const
    const ownerMemberId = "gid://sagittarius/NamespaceMember/6" as const
    const ownerUserId = "gid://sagittarius/User/7" as const
    const admin = "gid://sagittarius/NamespaceRole/8" as const
    const invite = {namespaceId, userIds: [userId]}
    const saved = {memberId, roleIds: [reader, editor]}
    const rejected = {memberId, roleIds: [reader]}
    const member = {
        __typename: "NamespaceMember",
        id: memberId,
        namespace: {__typename: "Namespace", id: namespaceId},
        user: {__typename: "User", id: userId, username: "alex"},
        roles: {count: 0},
        userAbilities: {assignMemberRoles: true, deleteMember: false},
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
    }
    const errors = [{__typename: "Error", errorCode: "MISSING_PERMISSION", details: null}]
    const link = new MockLink([
        {
            request: {query: bulkInvite, variables: invite},
            result: {data: {namespacesMembersBulkInvite: {errors: [], namespaceMembers: [member]}}},
        },
        {
            request: {query: assignRoles, variables: saved},
            result: {data: {namespacesMembersAssignRoles: {errors: []}}},
        },
        {
            request: {query: assignRoles, variables: rejected},
            result: {data: {namespacesMembersAssignRoles: {errors}}},
        },
    ])
    const client = new GraphqlClient(new ApolloClient({link, cache: new InMemoryCache()}))
    // The invite dialog only offers users once the member list is populated, and
    // a namespace always has its owner, so seed the owner before inviting Alex.
    const owner: NamespaceMember = {
        __typename: "NamespaceMember",
        id: ownerMemberId,
        namespace: {__typename: "Namespace", id: namespaceId},
        user: {__typename: "User", id: ownerUserId, username: "owner"},
        roles: {count: 1, nodes: [{id: admin}]},
        userAbilities: {assignMemberRoles: true, deleteMember: true},
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
    }
    const ownerRow = {id: ownerMemberId, roles: {count: 1, nodes: [{id: admin}]}}
    const store = {members: [new View(owner)] as View<NamespaceMember>[]}
    const service = new MemberService(client, {
        getState: () => store.members,
        setState: update => {
            store.members = typeof update === "function" ? update(store.members) : update
        },
    })

    await service.memberBulkInvite(invite)
    expect(service.values({namespaceId})).toMatchObject([
        ownerRow,
        {id: memberId, user: {id: userId, username: "alex"}, roles: {count: 0}},
    ])

    await service.memberAssignRoles(saved)
    const savedList = [ownerRow, {id: memberId, roles: {count: 2, nodes: [{id: reader}, {id: editor}]}}]
    expect(service.values({namespaceId})).toMatchObject(savedList)

    const result = await service.memberAssignRoles(rejected)
    expect(result?.errors).toEqual(errors)
    expect(service.values({namespaceId})).toMatchObject(savedList)
})
