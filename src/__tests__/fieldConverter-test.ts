import { EnumTypeComposer, schemaComposer, SchemaComposer } from 'graphql-compose';
import { UserModel } from '../__mocks__/userModel';
import { mongoose } from '../__mocks__/mongooseCommon';
import {
  arrayToGraphQL,
  ComplexTypes,
  convertFieldToGraphQL,
  convertModelToGraphQL,
  deriveComplexType,
  documentArrayToGraphQL,
  embeddedToGraphQL,
  enumToGraphQL,
  getFieldsFromModel,
  referenceToGraphQL,
  scalarToGraphQL,
} from '../fieldsConverter';
import GraphQLMongoID from '../types/MongoID';
import GraphQLBSONDecimal from '../types/BSONDecimal';

describe('fieldConverter', () => {
  const fields: { [key: string]: any } = getFieldsFromModel(UserModel);
  const fieldNames = Object.keys(fields);

  describe('getFieldsFromModel()', () => {
    it('should get fieldsMap from mongoose model', () => {
      expect(Object.keys(fields)).toEqual(expect.arrayContaining(['n', 'createdAt', '_id']));
    });

    it('should skip double undescored fields', () => {
      const hiddenFields = fieldNames.filter((name) => name.startsWith('__'));
      expect(hiddenFields).toHaveLength(0);
    });

    it('should throw Exception, if model does `schema.path` property', () => {
      expect(() => {
        const wrongArgs: any = [{ a: 1 }];
        // @ts-expect-error
        getFieldsFromModel(...wrongArgs);
      }).toThrow(/incorrect mongoose model/);
      expect(() => {
        const wrongArgs: any = [{ schema: {} }];
        // @ts-expect-error
        getFieldsFromModel(...wrongArgs);
      }).toThrow(/incorrect mongoose model/);
    });
  });

  describe('deriveComplexType()', () => {
    it('should throw error on incorrect mongoose field', () => {
      const err = /incorrect mongoose field/;
      expect(() => {
        const wrongArgs: any = [];
        // @ts-expect-error
        deriveComplexType(...wrongArgs);
      }).toThrow(err);
      expect(() => {
        const wrongArgs = [123];
        // @ts-expect-error
        deriveComplexType(...wrongArgs);
      }).toThrow(err);
      expect(() => {
        const wrongArgs = [{ a: 1 }];
        // @ts-expect-error
        deriveComplexType(...wrongArgs);
      }).toThrow(err);
      expect(() => {
        const wrongArgs = [{ path: 'name' }];
        // @ts-expect-error
        deriveComplexType(...wrongArgs);
      }).toThrow(err);
      expect(() => {
        deriveComplexType({ path: 'name', instance: 'Abc' });
      }).not.toThrow(err);
    });

    it('should derive DOCUMENT_ARRAY', () => {
      expect(deriveComplexType(fields.languages)).toBe(ComplexTypes.DOCUMENT_ARRAY);
      expect(deriveComplexType(fields.periods)).toBe(ComplexTypes.DOCUMENT_ARRAY);
    });

    it('should derive EMBEDDED', () => {
      expect(deriveComplexType(fields.contacts)).toBe(ComplexTypes.EMBEDDED);
      expect(deriveComplexType(fields.subDoc)).toBe(ComplexTypes.EMBEDDED);
    });

    it('should derive DECIMAL', () => {
      expect(deriveComplexType(fields.salary)).toBe(ComplexTypes.DECIMAL);
    });

    it('should derive ARRAY', () => {
      expect(deriveComplexType(fields.users)).toBe(ComplexTypes.ARRAY);
      expect(deriveComplexType(fields.skills)).toBe(ComplexTypes.ARRAY);
      expect(deriveComplexType(fields.employment)).toBe(ComplexTypes.ARRAY);
    });

    it('should derive ENUM', () => {
      expect(deriveComplexType(fields.gender)).toBe(ComplexTypes.ENUM);
      expect(deriveComplexType(fields.languages.schema.paths.ln)).toBe(ComplexTypes.ENUM);
      expect(deriveComplexType(fields.languages.schema.paths.sk)).toBe(ComplexTypes.ENUM);
    });

    it('should derive REFERENCE', () => {
      expect(deriveComplexType(fields.user)).toBe(ComplexTypes.REFERENCE);
    });

    it('should derive SCALAR', () => {
      expect(deriveComplexType(fields.n)).toBe(ComplexTypes.SCALAR);
      expect(deriveComplexType(fields.relocation)).toBe(ComplexTypes.SCALAR);
      expect(deriveComplexType(fields.age)).toBe(ComplexTypes.SCALAR);
      expect(deriveComplexType(fields.createdAt)).toBe(ComplexTypes.SCALAR);

      expect(deriveComplexType(fields.gender)).not.toBe(ComplexTypes.SCALAR);
      expect(deriveComplexType(fields.subDoc)).not.toBe(ComplexTypes.SCALAR);
    });

    it('should derive MIXED mongoose type', () => {
      expect(deriveComplexType(fields.someDynamic)).toBe(ComplexTypes.MIXED);
    });

    it('should derive Number mongoose type', () => {
      expect(deriveComplexType(fields.numTest)).toBe(ComplexTypes.SCALAR);
    });

    it('should derive Enum Number mongoose type', () => {
      expect(deriveComplexType(fields.statusCode)).toBe(ComplexTypes.SCALAR);
    });
  });

  describe('convertFieldToGraphQL()', () => {
    it('should convert any mongoose field to graphQL type', () => {
      const mongooseField = {
        path: 'strFieldName',
        instance: 'String',
      };
      expect(convertFieldToGraphQL(mongooseField, '', schemaComposer)).toBe('String');
    });

    it('should add GraphQLMongoID to schemaComposer', () => {
      schemaComposer.clear();
      expect(schemaComposer.has('MongoID')).toBeFalsy();
      const mongooseField = {
        path: 'strFieldName',
        instance: 'ObjectID',
      };
      expect(convertFieldToGraphQL(mongooseField, '', schemaComposer)).toBe('MongoID');
      expect(schemaComposer.get('MongoID').getType()).toBe(GraphQLMongoID);
    });

    it('should use existed GraphQLMongoID in schemaComposer', () => {
      schemaComposer.clear();
      expect(schemaComposer.has('MongoID')).toBeFalsy();
      const customType = schemaComposer.createScalarTC('MyMongoId');
      schemaComposer.set('MongoID', customType);
      const mongooseField = {
        path: 'strFieldName',
        instance: 'ObjectID',
      };
      expect(convertFieldToGraphQL(mongooseField, '', schemaComposer)).toBe('MongoID');
      expect(schemaComposer.get('MongoID')).toBe(customType);
      schemaComposer.delete('MongoID');
    });

    it('should convert any mongoose field to graphQL type', () => {
      schemaComposer.clear();
      expect(schemaComposer.has('BSONDecimal')).toBeFalsy();
      const mongooseField = {
        path: 'salary',
        instance: 'Decimal128',
      };
      expect(convertFieldToGraphQL(mongooseField, '', schemaComposer)).toBe('BSONDecimal');
      expect(schemaComposer.has('BSONDecimal')).toBeTruthy();
      expect(schemaComposer.get('BSONDecimal').getType()).toBe(GraphQLBSONDecimal);
    });

    it('should use Scalar[float] for Enum Numbers', () => {
      schemaComposer.clear();
      expect(schemaComposer.has('statusCode')).toBeFalsy();
      const mongooseField = {
        path: 'statusCode',
        instance: 'Number',
        enumValues: [1, 2, 3],
      };
      expect(convertFieldToGraphQL(mongooseField, '', schemaComposer)).toBe('Float');
    });
  });

  describe('scalarToGraphQL()', () => {
    it('should properly convert mongoose scalar type to default graphQL types', () => {
      expect(scalarToGraphQL({ instance: 'String' })).toBe('String');
      expect(scalarToGraphQL({ instance: 'Number' })).toBe('Float');
      expect(scalarToGraphQL({ instance: 'Boolean' })).toBe('Boolean');
      expect(scalarToGraphQL({ instance: 'ObjectID' })).toBe('MongoID');
    });

    it('should properly convert mongoose scalar type to scalar graphql-compose types', () => {
      expect(scalarToGraphQL({ instance: 'Date' })).toBe('Date');
      expect(scalarToGraphQL({ instance: 'Buffer' })).toBe('Buffer');
      expect(scalarToGraphQL({ instance: 'abrakadabra' })).toBe('JSON');
    });
  });

  describe('arrayToGraphQL()', () => {
    it('should produce GraphQLList', () => {
      const skillsType = arrayToGraphQL(fields.skills, '', schemaComposer);
      expect(skillsType).toEqual(['String']);
    });
  });

  describe('enumToGraphQL()', () => {
    it('should be instance of GraphQLEnumType', () => {
      const genderEnum = enumToGraphQL(fields.gender, '', schemaComposer);
      expect(genderEnum).toBeInstanceOf(EnumTypeComposer);
    });

    it('should have type name `Enum${FieldName}`', () => {
      const genderEnum = enumToGraphQL(fields.gender, '', schemaComposer);
      expect(genderEnum.getTypeName()).toBe('EnumGender');
    });

    it('should pass all enum values to GQ type', () => {
      const genderEnum = enumToGraphQL(fields.gender, '', schemaComposer);
      expect(genderEnum.getFieldNames().length).toBe(fields.gender.enumValues.length);
      expect(genderEnum.getField('male').value).toBe(fields.gender.enumValues[0]);
    });

    it('should work for Enums with keys preparation', () => {
      const model = mongoose.model(
        'EnumTest',
        new mongoose.Schema({
          oc: {
            type: String,
            enum: ['ocpp1.6', 'ocpp2.0'],
          },
        })
      );
      const modelFields = getFieldsFromModel(model);
      const ocEnum = enumToGraphQL(modelFields.oc, '', schemaComposer);
      expect(ocEnum.getFieldNames()).toEqual(['ocpp1_6', 'ocpp2_0']);
    });

    it('keeps colliding values representable without reassigning existing enum names', () => {
      const values = ['in-progress', 'in_progress', 'in_progress_2', 'A+', 'A-', 'A+', 'A*'];
      const field = new mongoose.Schema({ status: { type: String, enum: values } }).path('status');
      const status = enumToGraphQL(field, 'Collision', schemaComposer).getType();

      expect(status.parseValue('in_progress')).toBe('in_progress');
      expect(status.parseValue('in_progress_2')).toBe('in_progress_2');
      expect(status.parseValue('A_')).toBe('A*');
      expect(status.getValues()).toHaveLength(new Set(values).size);
      for (const value of values) {
        expect(status.parseValue(status.serialize(value))).toBe(value);
      }
    });

    it('should work with EMPTY_STRING & NULL', () => {
      const model = mongoose.model(
        'EnumTestEmpty',
        new mongoose.Schema({
          some: {
            type: String,
            enum: ['', null, 'val1'],
          },
        })
      );
      const modelFields = getFieldsFromModel(model);
      const SomeEnum = enumToGraphQL(modelFields.some, '', schemaComposer);
      expect(SomeEnum.getFieldNames()).toEqual(['EMPTY_STRING', 'NULL', 'val1']);
    });
  });

  describe('embeddedToGraphQL()', () => {
    it('should set name to graphql type', () => {
      const embeddedTC = embeddedToGraphQL(fields.contacts, '', schemaComposer);
      expect(embeddedTC.getTypeName()).toBe('Contacts');
    });

    it('should have embedded fields', () => {
      const embeddedTC: any = embeddedToGraphQL(fields.contacts, '', schemaComposer);
      const embeddedFields = embeddedTC.getFields();
      expect(embeddedFields.email).toBeTruthy();
      expect(embeddedFields.locationId).toBeTruthy();
      expect(embeddedFields._id).toBeTruthy();
    });

    it('test object with field as array', () => {
      const someDeepTC = embeddedToGraphQL(fields.someDeep, '', schemaComposer);
      expect(someDeepTC.getTypeName()).toBe('SomeDeep');
      expect(someDeepTC.getFieldTypeName('periods')).toBe('[SomeDeepPeriods]');
      const tc = someDeepTC.getFieldOTC('periods');
      expect(tc.hasField('from')).toBeTruthy();
      expect(tc.hasField('to')).toBeTruthy();
    });
  });

  describe('documentArrayToGraphQL()', () => {
    it('test schema as array', () => {
      const languagesTypeAsList = documentArrayToGraphQL(fields.languages, '', schemaComposer);
      const languagesType = languagesTypeAsList[0];
      const languagesFields = languagesType.getFields();

      expect(Array.isArray(languagesTypeAsList)).toBeTruthy();
      expect(languagesType.getTypeName()).toBe('Languages');
      expect(languagesFields._id).toBeTruthy();
    });

    it('test object as array', () => {
      const periodsTypeAsList = documentArrayToGraphQL(fields.periods, '', schemaComposer);
      const periodsType = periodsTypeAsList[0];
      const periodsFields = periodsType.getFields();
      expect(Array.isArray(periodsTypeAsList)).toBeTruthy();
      expect(periodsType.getTypeName()).toBe('Periods');
      expect(periodsFields.from).toBeTruthy();
      expect(periodsFields.to).toBeTruthy();
    });
  });

  describe('referenceToGraphQL()', () => {
    it('should return type of field', () => {
      expect(referenceToGraphQL(fields.user)).toBe('MongoID');
    });
  });

  describe('convertModelToGraphQL()', () => {
    const sc = new SchemaComposer();
    const tc = convertModelToGraphQL(UserModel, 'User', sc);

    it('should work with String', () => {
      expect(tc.getFieldTypeName('name')).toBe('String!');
      expect(tc.getFieldTypeName('skills')).toBe('[String]');
    });

    it('should work with Number', () => {
      expect(tc.getFieldTypeName('age')).toBe('Float');
    });

    it('should work with ObjectId', () => {
      expect(tc.getFieldTypeName('user')).toBe('MongoID');
    });

    it('should work with Enum', () => {
      expect((tc.getFieldTC('gender') as EnumTypeComposer).getFieldNames()).toEqual([
        'male',
        'female',
        'ladyboy',
      ]);

      expect((tc.getFieldTC('employment') as EnumTypeComposer).getFieldNames()).toEqual([
        'full',
        'partial',
        'remote',
      ]);
    });

    it('should work with Boolean', () => {
      expect(tc.getFieldTypeName('relocation')).toBe('Boolean');
    });

    it('should extract sub schemas', () => {
      const contactsTC = tc.getFieldOTC('contacts');
      expect(contactsTC.getFieldNames()).toEqual(['phones', 'email', 'skype', 'locationId', '_id']);
    });

    it('should skip __secretField', () => {
      expect(tc.hasField('__secretField')).toBeFalsy();
    });

    it('should work with Mixed', () => {
      expect(tc.getFieldTypeName('someDynamic')).toBe('JSON');
    });

    it('should work with Array', () => {
      expect(tc.getFieldTypeName('periods')).toBe('[UserPeriods]');
      expect(sc.getOTC('UserPeriods').getFieldNames()).toEqual(['from', 'to', '_id']);

      expect(tc.getFieldTypeName('someDeep')).toBe('UserSomeDeep');
      expect(tc.getFieldOTC('someDeep').getFieldTypeName('periods')).toBe('[UserSomeDeepPeriods]');
      expect(sc.getOTC('UserSomeDeepPeriods').getFieldNames()).toEqual(['from', 'to', '_id']);
    });

    it('should work with Decimal128', () => {
      expect(tc.getFieldTypeName('salary')).toBe('BSONDecimal');
    });

    it('should work with Map', () => {
      expect(tc.getFieldTypeName('mapField')).toBe('JSON');
      expect(tc.getFieldTypeName('mapFieldDeep')).toBe('UserMapFieldDeep');
      expect(tc.getFieldOTC('mapFieldDeep').getFieldTypeName('subField')).toBe('JSON');
    });
  });
});
