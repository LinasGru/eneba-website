<?php

namespace App\Controller;

use App\Dto\CreateOrderRequest;
use App\Dto\PayRequest;
use App\Entity\User;
use App\Service\OrderService;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/**
 * All routes require a valid JWT (access_control ^/api/orders in security.yaml -> 401),
 * and OrderService answers 403 for another user's order.
 */
#[Route('/api/orders')]
final class OrderController
{
    public function __construct(private readonly OrderService $orders)
    {
    }

    /** Reserve keys for 15 minutes. 409 out_of_stock if an offer has too few keys. */
    #[Route('', methods: ['POST'])]
    public function create(
        #[CurrentUser] User $user,
        #[MapRequestPayload(validationFailedStatusCode: 422)] CreateOrderRequest $body,
    ): JsonResponse {
        return new JsonResponse($this->orders->create((int) $user->getId(), $body), Response::HTTP_CREATED);
    }

    #[Route('/{id}/pay', requirements: ['id' => '\d+'], methods: ['POST'])]
    public function pay(
        int $id,
        #[CurrentUser] User $user,
        #[MapRequestPayload(validationFailedStatusCode: 422)] PayRequest $body,
    ): JsonResponse {
        return new JsonResponse($this->orders->pay($id, (int) $user->getId(), $body->digits()));
    }

    #[Route('', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        return new JsonResponse($this->orders->list((int) $user->getId()));
    }

    #[Route('/{id}', requirements: ['id' => '\d+'], methods: ['GET'])]
    public function show(int $id, #[CurrentUser] User $user): JsonResponse
    {
        return new JsonResponse($this->orders->view($id, (int) $user->getId()));
    }
}
