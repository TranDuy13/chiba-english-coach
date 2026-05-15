import { applyDecorators, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { ApiOperation } from "@nestjs/swagger";

/**
 * Composite decorator for all POST endpoints.
 * Combines @Post(path) + explicit @HttpCode + @ApiOperation.
 * Use HttpStatus.CREATED (201) for resource-creating endpoints,
 * HttpStatus.OK (200) for query-style POST endpoints.
 */
export function ApiPost(
  path: string,
  status: HttpStatus = HttpStatus.OK,
): MethodDecorator {
  return applyDecorators(
    Post(path),
    HttpCode(status),
    ApiOperation({ operationId: path.replace(/[^a-zA-Z0-9]/g, "_") }),
  );
}
