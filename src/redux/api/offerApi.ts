import { tagTypes } from "../tagTypes";
import { baseApi } from "./baseApi";

// An offer change also changes the listing's offer count (My Listings,
// dashboard recent listings: `property` tag) and the seller's dashboard
// stats (`profile` tag), so refresh those too.
const offerChangeTags = [tagTypes.offer, tagTypes.property, tagTypes.profile];

const offerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    createOffer: builder.mutation({
      query: (data) => ({
        url: "/offers",
        method: "POST",
        body: data,
      }),
      invalidatesTags: offerChangeTags,
    }),
    getMyOffers: builder.query({
      query: (params) => ({
        url: "/offers/my-offers",
        method: "GET",
        params,
      }),
      providesTags: [tagTypes.offer],
    }),
    withdrawOffer: builder.mutation({
      query: (id) => ({
        url: `/offers/${id}/withdraw`,
        method: "PATCH",
      }),
      invalidatesTags: offerChangeTags,
    }),
    getMyReceivedOffers: builder.query({
      query: (params) => ({
        url: "/offers/received-offers",
        method: "GET",
        params,
      }),
      providesTags: [tagTypes.offer],
    }),
    getSingleOffer: builder.query({
      query: (id) => ({
        url: `/offers/${id}`,
        method: "GET",
      }),
      providesTags: [tagTypes.offer],
    }),
    sentCounterOffer: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/offers/${id}/counter`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: offerChangeTags,
    }),
    acceptOffer: builder.mutation({
      query: (id) => ({
        url: `/offers/${id}/accept`,
        method: "PATCH",
      }),
      invalidatesTags: offerChangeTags,
    }),
    rejectOffer: builder.mutation({
      query: (id) => ({
        url: `/offers/${id}/reject`,
        method: "PATCH",
      }),
      invalidatesTags: offerChangeTags,
    }),
  }),
});

export const {
  useCreateOfferMutation,
  useGetMyOffersQuery,
  useWithdrawOfferMutation,
  useGetMyReceivedOffersQuery,
  useSentCounterOfferMutation,
  useAcceptOfferMutation,
  useGetSingleOfferQuery,
  useRejectOfferMutation,
} = offerApi;
