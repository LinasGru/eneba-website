<?php

namespace App\Controller;

use App\Dto\RegisterRequest;
use App\Entity\User;
use App\Security\UserView;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[Route('/api/auth')]
final class AuthController
{
    /** Creates the account and logs the user in: returns {token, user} like login does. */
    #[Route('/register', methods: ['POST'])]
    public function register(
        #[MapRequestPayload(validationFailedStatusCode: 422)] RegisterRequest $body,
        UserPasswordHasherInterface $hasher,
        EntityManagerInterface $em,
        JWTTokenManagerInterface $jwt,
    ): JsonResponse {
        $user = new User($body->email);
        $user->setPasswordHash($hasher->hashPassword($user, $body->password));

        try {
            $em->persist($user);
            $em->flush();
        } catch (UniqueConstraintViolationException) {
            // The unique index decides, so two simultaneous sign-ups with one email cannot both succeed.
            throw new ConflictHttpException('An account with this email already exists.');
        }

        return new JsonResponse(['token' => $jwt->create($user), 'user' => UserView::of($user)], Response::HTTP_CREATED);
    }

    /**
     * Never runs: the "login" firewall (json_login) handles POST /api/auth/login before the controller.
     * The route only has to exist so the router does not answer 404 first.
     */
    #[Route('/login', methods: ['POST'])]
    public function login(): never
    {
        throw new \LogicException('Handled by the json_login firewall.');
    }

    /** Requires a valid JWT (access_control in security.yaml). */
    #[Route('/me', methods: ['GET'])]
    public function me(#[CurrentUser] User $user): JsonResponse
    {
        return new JsonResponse(UserView::of($user));
    }
}
